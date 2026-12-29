package main

import (
	"fmt"
	"os"
	"path/filepath"

	"github.com/klippa-app/go-pdfium"
	"github.com/klippa-app/go-pdfium/requests"
	"github.com/klippa-app/go-pdfium/responses"
)

func extractText(instance pdfium.Pdfium, doc *responses.OpenDocument, textsDir string, pageCount int) {
	fmt.Printf("Extracting text from %d pages...\n", pageCount)

	for i := 0; i < pageCount; i++ {
		pageNum := i + 1
		pageIndex := i

		result, err := instance.GetPageText(&requests.GetPageText{
			Page: requests.Page{
				ByIndex: &requests.PageByIndex{
					Document: doc.Document,
					Index:    pageIndex,
				},
			},
		})
		if err != nil {
			fmt.Fprintf(os.Stderr, "  Warning: Could not extract text from page %d: %v\n", pageNum, err)
			continue
		}

		text := ""
		if result != nil {
			text = result.Text
		}

		outputFile := filepath.Join(textsDir, fmt.Sprintf("page_%02d.txt", pageNum))
		if err := os.WriteFile(outputFile, []byte(text), 0644); err != nil {
			fmt.Fprintf(os.Stderr, "  Warning: Could not write text file for page %d: %v\n", pageNum, err)
		}
	}

	fmt.Printf("Text extraction complete: %d pages → %s\n", pageCount, textsDir)
}
