package main

import (
	"fmt"
	"image/png"
	"os"
	"path/filepath"

	"github.com/klippa-app/go-pdfium"
	"github.com/klippa-app/go-pdfium/requests"
	"github.com/klippa-app/go-pdfium/responses"
)

func renderPages(instance pdfium.Pdfium, doc *responses.OpenDocument, imagesDir string, pageCount int, dpi int) {
	fmt.Printf("Rendering PDF pages to images (DPI=%d)...\n", dpi)

	for i := 0; i < pageCount; i++ {
		pageNum := i + 1
		pageIndex := i

		result, err := instance.RenderPageInDPI(&requests.RenderPageInDPI{
			DPI: dpi,
			Page: requests.Page{
				ByIndex: &requests.PageByIndex{
					Document: doc.Document,
					Index:    pageIndex,
				},
			},
		})
		if err != nil {
			fmt.Fprintf(os.Stderr, "  Warning: Could not render page %d: %v\n", pageNum, err)
			continue
		}

		outputFile := filepath.Join(imagesDir, fmt.Sprintf("page_%02d.png", pageNum))
		f, err := os.Create(outputFile)
		if err != nil {
			result.Cleanup()
			fmt.Fprintf(os.Stderr, "  Warning: Could not create image file for page %d: %v\n", pageNum, err)
			continue
		}

		if err := png.Encode(f, result.Result.Image); err != nil {
			f.Close()
			result.Cleanup()
			fmt.Fprintf(os.Stderr, "  Warning: Could not encode PNG for page %d: %v\n", pageNum, err)
			continue
		}

		if err := f.Close(); err != nil {
			result.Cleanup()
			fmt.Fprintf(os.Stderr, "  Warning: Could not finalize image file for page %d: %v\n", pageNum, err)
			continue
		}
		result.Cleanup()
	}

	fmt.Printf("Page image rendering complete: %d pages → %s\n", pageCount, imagesDir)
}
