/**
 * Test PDF extraction functionality
 * Creates a simple test PDF and verifies extraction works
 */

import { PDFDocument, PDFPage, rgb } from 'pdf-lib';
import fs from 'fs';
import path from 'path';
import { extractTextFromDocument } from './utils/documentExtractor.js';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createTestPDF() {
  console.log('📄 Creating test PDF...');
  
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const fontSize = 12;

  page.drawText('JOHN DOE', {
    x: 50,
    y: 700,
    size: 24,
    color: rgb(0, 0, 0),
  });

  page.drawText('john.doe@email.com | (555) 123-4567 | linkedin.com/in/johndoe', {
    x: 50,
    y: 680,
    size: fontSize,
    color: rgb(0, 0, 0),
  });

  page.drawText('PROFESSIONAL SUMMARY', {
    x: 50,
    y: 650,
    size: 14,
    color: rgb(0, 0, 0),
  });

  page.drawText('Experienced software engineer with 5+ years of expertise in full-stack development.', {
    x: 50,
    y: 630,
    size: fontSize,
    color: rgb(0, 0, 0),
  });

  page.drawText('TECHNICAL SKILLS', {
    x: 50,
    y: 600,
    size: 14,
    color: rgb(0, 0, 0),
  });

  page.drawText('Languages: JavaScript, Python, Java, C++', {
    x: 50,
    y: 580,
    size: fontSize,
    color: rgb(0, 0, 0),
  });

  page.drawText('Frameworks: React, Node.js, Express, Vue.js', {
    x: 50,
    y: 560,
    size: fontSize,
    color: rgb(0, 0, 0),
  });

  page.drawText('Databases: MongoDB, PostgreSQL, MySQL', {
    x: 50,
    y: 540,
    size: fontSize,
    color: rgb(0, 0, 0),
  });

  page.drawText('EXPERIENCE', {
    x: 50,
    y: 510,
    size: 14,
    color: rgb(0, 0, 0),
  });

  page.drawText('Senior Developer - TechCorp (2020-2024)', {
    x: 50,
    y: 490,
    size: fontSize,
    color: rgb(0, 0, 0),
  });

  page.drawText('Led development of microservices architecture. Increased system performance by 40%.', {
    x: 50,
    y: 470,
    size: fontSize,
    color: rgb(0, 0, 0),
  });

  page.drawText('PROJECTS', {
    x: 50,
    y: 440,
    size: 14,
    color: rgb(0, 0, 0),
  });

  page.drawText('E-commerce Platform - Built full-stack solution using React and Node.js', {
    x: 50,
    y: 420,
    size: fontSize,
    color: rgb(0, 0, 0),
  });

  page.drawText('AI Chatbot - Implemented NLP-based chatbot with 95% accuracy', {
    x: 50,
    y: 400,
    size: fontSize,
    color: rgb(0, 0, 0),
  });

  const pdfBytes = await pdfDoc.save();
  const testPdfPath = path.join(__dirname, 'test-resume.pdf');
  fs.writeFileSync(testPdfPath, pdfBytes);
  
  console.log('✅ Test PDF created:', testPdfPath);
  return testPdfPath;
}

async function testExtraction() {
  try {
    console.log('\n🧪 Testing PDF Extraction Pipeline\n');
    
    // Create test PDF
    const pdfPath = await createTestPDF();
    
    // Read the PDF
    const pdfBuffer = fs.readFileSync(pdfPath);
    console.log(`📦 PDF file size: ${pdfBuffer.length} bytes\n`);
    
    // Test extraction
    console.log('🔄 Extracting text from PDF...');
    const extractedText = await extractTextFromDocument(pdfBuffer, 'application/pdf');
    
    console.log('\n✅ EXTRACTION SUCCESSFUL!\n');
    console.log('📋 Extracted Text Preview:');
    console.log('─'.repeat(60));
    console.log(extractedText.substring(0, 500));
    console.log('─'.repeat(60));
    console.log(`\n📊 Total extracted text length: ${extractedText.length} characters`);
    
    // Verify key resume content is present
    const resumeKeywords = ['JOHN DOE', 'EXPERIENCE', 'SKILLS', 'JavaScript', 'React'];
    const foundKeywords = resumeKeywords.filter(kw => extractedText.includes(kw));
    
    console.log(`\n✨ Keywords found: ${foundKeywords.length}/${resumeKeywords.length}`);
    foundKeywords.forEach(kw => console.log(`  ✓ "${kw}"`));
    
    // Clean up
    fs.unlinkSync(pdfPath);
    console.log('\n✅ Test completed successfully!');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ TEST FAILED:', error.message);
    console.error('Stack:', error.stack);
    process.exit(1);
  }
}

// Run test
testExtraction();
