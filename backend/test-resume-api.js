/**
 * Test the complete resume validation API
 */

import { PDFDocument, rgb } from 'pdf-lib';
import fs from 'fs';
import path from 'path';
import FormData from 'form-data';
import fetch from 'node-fetch';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createTestResumePDF() {
  console.log('📄 Creating test resume PDF...');
  
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);

  page.drawText('JOHN DOE', { x: 50, y: 700, size: 20 });
  page.drawText('john.doe@email.com | (555) 123-4567', { x: 50, y: 680, size: 12 });
  page.drawText('PROFESSIONAL SUMMARY', { x: 50, y: 650, size: 14 });
  page.drawText('Experienced software engineer with 5+ years of full-stack development expertise.', { x: 50, y: 630, size: 12 });
  page.drawText('TECHNICAL SKILLS', { x: 50, y: 600, size: 14 });
  page.drawText('Languages: JavaScript, Python, Java | Frameworks: React, Node.js, Express', { x: 50, y: 580, size: 12 });
  page.drawText('Databases: MongoDB, PostgreSQL | Cloud: AWS, Docker, Kubernetes', { x: 50, y: 560, size: 12 });
  page.drawText('PROFESSIONAL EXPERIENCE', { x: 50, y: 530, size: 14 });
  page.drawText('Senior Software Engineer - TechCorp (2020-2024)', { x: 50, y: 510, size: 12 });
  page.drawText('Led development of microservices architecture. Improved system performance by 40%.', { x: 50, y: 490, size: 12 });
  page.drawText('PROJECTS', { x: 50, y: 460, size: 14 });
  page.drawText('E-Commerce Platform - Built full-stack solution using React, Node.js, and MongoDB', { x: 50, y: 440, size: 12 });
  page.drawText('AI-Powered Chatbot - NLP-based conversational interface with 95% accuracy', { x: 50, y: 420, size: 12 });

  const pdfBytes = await pdfDoc.save();
  const pdfPath = path.join(__dirname, 'test-resume-api.pdf');
  fs.writeFileSync(pdfPath, pdfBytes);
  
  console.log('✅ Test resume PDF created:', pdfPath);
  return pdfPath;
}

async function testResumeValidationAPI() {
  try {
    console.log('\n🧪 Testing Resume Validation API\n');
    
    // Create test resume
    const pdfPath = await createTestResumePDF();
    
    // Prepare form data
    console.log('📤 Uploading resume to API...');
    const form = new FormData();
    form.append('file', fs.createReadStream(pdfPath));
    
    // Send to validation endpoint
    const response = await fetch('http://localhost:5001/api/resume/validate', {
      method: 'POST',
      body: form,
      headers: form.getHeaders()
    });
    
    const result = await response.json();
    
    console.log('\n📋 API Response:');
    console.log(JSON.stringify(result, null, 2));
    
    if (result.isResume) {
      console.log('\n✅ SUCCESS! Resume validated successfully');
      console.log(`📊 Confidence: ${result.confidence}%`);
      console.log(`💬 Message: ${result.reason}`);
    } else {
      console.log('\n⚠️  File not recognized as resume');
      console.log(`📝 Reason: ${result.error}`);
    }
    
    // Clean up
    fs.unlinkSync(pdfPath);
    console.log('\n✅ Test completed!');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    process.exit(1);
  }
}

// Run test
testResumeValidationAPI();
