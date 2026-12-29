package main

import (
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"math"
	"os"
	"path/filepath"

	"github.com/klippa-app/go-pdfium"
	"github.com/klippa-app/go-pdfium/enums"
	"github.com/klippa-app/go-pdfium/references"
	"github.com/klippa-app/go-pdfium/requests"
	"github.com/klippa-app/go-pdfium/responses"
)

type ImageMeta struct {
	Page           int     `json:"page"`
	Index          int     `json:"index"`
	File           string  `json:"file"`
	X              float32 `json:"x"`
	Y              float32 `json:"y"`
	Width          float32 `json:"width"`
	Height         float32 `json:"height"`
	PageWidth      float32 `json:"page_width"`
	PageHeight     float32 `json:"page_height"`
	Classification string  `json:"classification"`
}

func round1(f float32) float32 {
	return float32(math.Round(float64(f)*10) / 10)
}

func classify(w, h, pageW, pageH float32) string {
	imgArea := w * h
	pageArea := pageW * pageH
	if pageArea > 0 && imgArea/pageArea > 0.95 {
		return "decorative"
	}
	if w < 30 || h < 30 {
		return "decorative"
	}
	return "content"
}

// isJPEG checks if data starts with JPEG magic bytes.
func isJPEG(data []byte) bool {
	return len(data) >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF
}

// renderImageObjToPNG renders an image object via FPDFImageObj_GetRenderedBitmap
// and encodes it as PNG to the given file path.
func renderImageObjToPNG(instance pdfium.Pdfium, doc *responses.OpenDocument, pageIndex int, pageObj references.FPDF_PAGEOBJECT, outputFile string) error {
	bmpResult, err := instance.FPDFImageObj_GetRenderedBitmap(&requests.FPDFImageObj_GetRenderedBitmap{
		Document: doc.Document,
		Page: requests.Page{
			ByIndex: &requests.PageByIndex{
				Document: doc.Document,
				Index:    pageIndex,
			},
		},
		ImageObject: pageObj,
	})
	if err != nil {
		return fmt.Errorf("GetRenderedBitmap: %w", err)
	}
	defer instance.FPDFBitmap_Destroy(&requests.FPDFBitmap_Destroy{Bitmap: bmpResult.Bitmap})

	widthResult, err := instance.FPDFBitmap_GetWidth(&requests.FPDFBitmap_GetWidth{Bitmap: bmpResult.Bitmap})
	if err != nil {
		return fmt.Errorf("GetWidth: %w", err)
	}
	heightResult, err := instance.FPDFBitmap_GetHeight(&requests.FPDFBitmap_GetHeight{Bitmap: bmpResult.Bitmap})
	if err != nil {
		return fmt.Errorf("GetHeight: %w", err)
	}
	strideResult, err := instance.FPDFBitmap_GetStride(&requests.FPDFBitmap_GetStride{Bitmap: bmpResult.Bitmap})
	if err != nil {
		return fmt.Errorf("GetStride: %w", err)
	}
	bufResult, err := instance.FPDFBitmap_GetBuffer(&requests.FPDFBitmap_GetBuffer{Bitmap: bmpResult.Bitmap})
	if err != nil {
		return fmt.Errorf("GetBuffer: %w", err)
	}
	fmtResult, err := instance.FPDFBitmap_GetFormat(&requests.FPDFBitmap_GetFormat{Bitmap: bmpResult.Bitmap})
	if err != nil {
		return fmt.Errorf("GetFormat: %w", err)
	}

	w := widthResult.Width
	h := heightResult.Height
	stride := strideResult.Stride
	buf := bufResult.Buffer

	img := image.NewRGBA(image.Rect(0, 0, w, h))

	for y := 0; y < h; y++ {
		rowStart := y * stride
		for x := 0; x < w; x++ {
			switch fmtResult.Format {
			case enums.FPDF_BITMAP_FORMAT_BGRA:
				offset := rowStart + x*4
				if offset+3 < len(buf) {
					img.SetRGBA(x, y, color.RGBA{R: buf[offset+2], G: buf[offset+1], B: buf[offset], A: buf[offset+3]})
				}
			case enums.FPDF_BITMAP_FORMAT_BGRX:
				offset := rowStart + x*4
				if offset+3 < len(buf) {
					img.SetRGBA(x, y, color.RGBA{R: buf[offset+2], G: buf[offset+1], B: buf[offset], A: 255})
				}
			case enums.FPDF_BITMAP_FORMAT_BGR:
				offset := rowStart + x*3
				if offset+2 < len(buf) {
					img.SetRGBA(x, y, color.RGBA{R: buf[offset+2], G: buf[offset+1], B: buf[offset], A: 255})
				}
			case enums.FPDF_BITMAP_FORMAT_GRAY:
				offset := rowStart + x
				if offset < len(buf) {
					img.SetRGBA(x, y, color.RGBA{R: buf[offset], G: buf[offset], B: buf[offset], A: 255})
				}
			}
		}
	}

	f, err := os.Create(outputFile)
	if err != nil {
		return fmt.Errorf("create file: %w", err)
	}
	if err := png.Encode(f, img); err != nil {
		f.Close()
		return fmt.Errorf("encode PNG: %w", err)
	}
	return f.Close()
}

func extractEmbeddedImages(instance pdfium.Pdfium, doc *responses.OpenDocument, embeddedDir string, pageCount int) {
	fmt.Println("Extracting embedded images from PDF...")
	totalImages := 0
	var metadata []ImageMeta

	for i := 0; i < pageCount; i++ {
		pageNum := i + 1
		pageIndex := i

		pageResult, err := instance.FPDF_LoadPage(&requests.FPDF_LoadPage{
			Document: doc.Document,
			Index:    pageIndex,
		})
		if err != nil {
			fmt.Fprintf(os.Stderr, "  Warning: Could not load page %d: %v\n", pageNum, err)
			continue
		}

		// Get page dimensions
		var pageW, pageH float32
		if pw, err := instance.FPDF_GetPageWidthF(&requests.FPDF_GetPageWidthF{
			Page: requests.Page{ByReference: &pageResult.Page},
		}); err == nil {
			pageW = pw.PageWidth
		}
		if ph, err := instance.FPDF_GetPageHeightF(&requests.FPDF_GetPageHeightF{
			Page: requests.Page{ByReference: &pageResult.Page},
		}); err == nil {
			pageH = ph.PageHeight
		}

		countResult, err := instance.FPDFPage_CountObjects(&requests.FPDFPage_CountObjects{
			Page: requests.Page{
				ByIndex: &requests.PageByIndex{
					Document: doc.Document,
					Index:    pageIndex,
				},
			},
		})
		if err != nil {
			instance.FPDF_ClosePage(&requests.FPDF_ClosePage{Page: pageResult.Page})
			continue
		}

		imgNum := 0
		for j := 0; j < countResult.Count; j++ {
			objResult, err := instance.FPDFPage_GetObject(&requests.FPDFPage_GetObject{
				Page: requests.Page{
					ByIndex: &requests.PageByIndex{
						Document: doc.Document,
						Index:    pageIndex,
					},
				},
				Index: j,
			})
			if err != nil {
				continue
			}

			typeResult, err := instance.FPDFPageObj_GetType(&requests.FPDFPageObj_GetType{
				PageObject: objResult.PageObject,
			})
			if err != nil || typeResult.Type != enums.FPDF_PAGEOBJ_IMAGE {
				continue
			}

			imgNum++

			// Get image bounds for metadata
			var imgX, imgY, imgW, imgH float32
			hasBounds := false
			if bounds, err := instance.FPDFPageObj_GetBounds(&requests.FPDFPageObj_GetBounds{
				PageObject: objResult.PageObject,
			}); err == nil {
				imgW = bounds.Right - bounds.Left
				imgH = bounds.Top - bounds.Bottom
				imgX = bounds.Left
				imgY = pageH - bounds.Top // convert to top-left origin
				hasBounds = true
			} else {
				fmt.Fprintf(os.Stderr, "  Warning: Could not get bounds for image %d on page %d: %v\n", imgNum, pageNum, err)
			}

			// Extract image data
			var filename string
			rawData, err := instance.FPDFImageObj_GetImageDataRaw(&requests.FPDFImageObj_GetImageDataRaw{
				ImageObject: objResult.PageObject,
			})
			if err == nil && isJPEG(rawData.Data) {
				filename = fmt.Sprintf("page_%02d_img_%02d.jpg", pageNum, imgNum)
				outputFile := filepath.Join(embeddedDir, filename)
				if err := os.WriteFile(outputFile, rawData.Data, 0644); err != nil {
					fmt.Fprintf(os.Stderr, "  Warning: Could not write image file: %v\n", err)
					continue
				}
				totalImages++
			} else {
				filename = fmt.Sprintf("page_%02d_img_%02d.png", pageNum, imgNum)
				outputFile := filepath.Join(embeddedDir, filename)
				if err := renderImageObjToPNG(instance, doc, pageIndex, objResult.PageObject, outputFile); err != nil {
					fmt.Fprintf(os.Stderr, "  Warning: Could not extract image %d from page %d: %v\n", imgNum, pageNum, err)
					continue
				}
				totalImages++
			}

			// Add metadata entry (only if bounds were successfully retrieved)
			if hasBounds {
				metadata = append(metadata, ImageMeta{
					Page:           pageNum,
					Index:          imgNum,
					File:           filename,
					X:              round1(imgX),
					Y:              round1(imgY),
					Width:          round1(imgW),
					Height:         round1(imgH),
					PageWidth:      round1(pageW),
					PageHeight:     round1(pageH),
					Classification: classify(imgW, imgH, pageW, pageH),
				})
			}
		}

		instance.FPDF_ClosePage(&requests.FPDF_ClosePage{Page: pageResult.Page})
	}

	// Write metadata.json (empty array if no images)
	if metadata == nil {
		metadata = []ImageMeta{}
	}
	jsonData, err := json.MarshalIndent(metadata, "", "  ")
	if err != nil {
		fmt.Fprintf(os.Stderr, "  Warning: Could not marshal metadata: %v\n", err)
	} else {
		metaFile := filepath.Join(embeddedDir, "metadata.json")
		if err := os.WriteFile(metaFile, jsonData, 0644); err != nil {
			fmt.Fprintf(os.Stderr, "  Warning: Could not write metadata.json: %v\n", err)
		}
	}

	fmt.Printf("Embedded image extraction complete: %d images → %s\n", totalImages, embeddedDir)
}
