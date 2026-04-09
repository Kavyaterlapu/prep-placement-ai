/**
 * Document extraction utilities
 * Extracts text from PDF and Word documents
 */

import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import mammoth from 'mammoth';

// Set up PDF.js worker from local node_modules
// This uses the worker file bundled with pdfjs-dist package
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  '../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
  import.meta.url
).href;

/**
 * Extract text from PDF buffer
 * @param {Buffer} fileBuffer - PDF file buffer
 * @returns {Promise<string>} Extracted text
 */
export async function extractTextFromPDF(fileBuffer) {
  try {
    console.log('Starting PDF extraction, buffer size:', fileBuffer.length);
    
    // Convert Buffer to Uint8Array (pdfjs-dist requires Uint8Array)
    const uint8Array = new Uint8Array(fileBuffer);
    
    const pdf = await pdfjsLib.getDocument({ data: uint8Array }).promise;
    console.log('PDF loaded, pages:', pdf.numPages);
    
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map(item => item.str).join(' ');
      fullText += pageText + '\n';
    }
    
    console.log('PDF extracted successfully, length:', fullText.length);
    
    if (!fullText || fullText.trim().length === 0) {
      console.warn('PDF parsed but no text extracted');
      return 'PDF document uploaded but appears to be image-based or scanned. Please upload a text-based PDF resume.';
    }
    
    return fullText;
  } catch (error) {
    console.error('PDF extraction error:', error);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    throw new Error(`Failed to extract text from PDF: ${error.message}`);
  }
}

/**
 * Extract text from Word document (.docx)
 * @param {Buffer} fileBuffer - DOCX file buffer
 * @returns {Promise<string>} Extracted text
 */
export async function extractTextFromDocx(fileBuffer) {
  try {
    const result = await mammoth.extractRawText({ buffer: fileBuffer });
    const text = result.value || '';
    console.log('DOCX extracted, length:', text.length);
    return text;
  } catch (error) {
    console.error('DOCX extraction failed:', error.message);
    throw new Error(`Failed to extract text from Word document: ${error.message}`);
  }
}

/**
 * Extract text from any supported document format
 * @param {Buffer} fileBuffer - File buffer
 * @param {string} mimeType - MIME type of the file
 * @returns {Promise<string>} Extracted text
 */
export async function extractTextFromDocument(fileBuffer, mimeType) {
  if (mimeType === 'application/pdf') {
    return extractTextFromPDF(fileBuffer);
  } else if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimeType === 'application/msword'
  ) {
    return extractTextFromDocx(fileBuffer);
  } else {
    throw new Error(`Unsupported document type: ${mimeType}`);
  }
}
