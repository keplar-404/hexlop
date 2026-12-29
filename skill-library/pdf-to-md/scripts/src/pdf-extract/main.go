package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/klippa-app/go-pdfium/requests"
)

func main() {
	flag.Usage = func() {
		fmt.Fprintf(os.Stderr, "Usage: pdf-extract <pdf_path> [--output <dir>] [--dpi <dpi>]\n")
	}

	outputDir := flag.String("output", "", "Output directory (default: docs/pdfscribe/<pdf-name>/extracts)")
	dpi := flag.Int("dpi", 300, "DPI for page images (default: 300)")
	flag.Parse()

	if flag.NArg() < 1 {
		flag.Usage()
		os.Exit(1)
	}

	pdfPath, err := filepath.Abs(flag.Arg(0))
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}

	if _, err := os.Stat(pdfPath); os.IsNotExist(err) {
		fmt.Fprintf(os.Stderr, "Error: PDF file not found: %s\n", pdfPath)
		os.Exit(1)
	}

	if !strings.EqualFold(filepath.Ext(pdfPath), ".pdf") {
		fmt.Fprintf(os.Stderr, "Error: Not a PDF file: %s\n", pdfPath)
		os.Exit(1)
	}

	pdfName := strings.TrimSuffix(filepath.Base(pdfPath), filepath.Ext(pdfPath))
	outDir := *outputDir
	if outDir == "" {
		cwd, err := os.Getwd()
		if err != nil {
			fmt.Fprintf(os.Stderr, "Error: could not determine working directory: %v\n", err)
			os.Exit(1)
		}
		outDir = filepath.Join(cwd, "docs", "pdfscribe", pdfName, "extracts")
	} else {
		absDir, err := filepath.Abs(outDir)
		if err != nil {
			fmt.Fprintf(os.Stderr, "Error: could not resolve output directory: %v\n", err)
			os.Exit(1)
		}
		outDir = absDir
	}

	imagesDir := filepath.Join(outDir, "images")
	textsDir := filepath.Join(outDir, "texts")
	embeddedDir := filepath.Join(outDir, "embedded")

	for _, dir := range []string{imagesDir, textsDir, embeddedDir} {
		if err := os.MkdirAll(dir, 0755); err != nil {
			fmt.Fprintf(os.Stderr, "Error creating directory %s: %v\n", dir, err)
			os.Exit(1)
		}
	}

	// Task 2: init pdfium
	instance, pool, err := initPdfium()
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}
	defer pool.Close()
	defer instance.Close()

	doc, err := openDocument(instance, pdfPath)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}
	defer instance.FPDF_CloseDocument(&requests.FPDF_CloseDocument{
		Document: doc.Document,
	})

	pageCount, err := getPageCount(instance, doc)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Printf("PDF loaded: %d pages\n", pageCount)

	extractText(instance, doc, textsDir, pageCount)
	renderPages(instance, doc, imagesDir, pageCount, *dpi)
	extractEmbeddedImages(instance, doc, embeddedDir, pageCount)

	// Print summary
	imageFiles, _ := filepath.Glob(filepath.Join(imagesDir, "*.png"))
	textFiles, _ := filepath.Glob(filepath.Join(textsDir, "*.txt"))
	embeddedFiles, _ := filepath.Glob(filepath.Join(embeddedDir, "*"))

	fmt.Printf("\nDone! Output: %s\n", outDir)
	fmt.Printf("  Images:   %s (%d files)\n", imagesDir, len(imageFiles))
	fmt.Printf("  Texts:    %s (%d files)\n", textsDir, len(textFiles))
	fmt.Printf("  Embedded: %s (%d files)\n", embeddedDir, len(embeddedFiles))
}
