/**
 * Test the resume parsing functionality
 * Directly tests the AI parsing of a resume
 */

import 'dotenv/config';
import { parseResumeFile } from './services/aiService.js';

const testResumeText = `
JOHN DOE
john.doe@email.com | (555) 123-4567 | linkedin.com/in/johndoe

PROFESSIONAL SUMMARY
Experienced software engineer with 5+ years of full-stack development expertise. 
Proven track record of building scalable applications and leading technical teams.

TECHNICAL SKILLS
Languages: JavaScript, Python, Java, TypeScript, C++
Frameworks: React, Vue.js, Node.js, Express, Django
Databases: MongoDB, PostgreSQL, MySQL, Redis
Cloud & DevOps: AWS, Docker, Kubernetes, CI/CD, GitHub Actions
Tools: Git, VS Code, JIRA, Figma

PROFESSIONAL EXPERIENCE
Senior Software Engineer - TechCorp Inc. (2020-2024)
- Led development of microservices architecture serving 1M+ users
- Increased system performance by 40% through optimization
- Mentored 5 junior developers and conducted code reviews
- Implemented CI/CD pipeline reducing deployment time by 60%

Full Stack Developer - StartupXYZ (2018-2020)
- Built and maintained REST APIs using Node.js and Express
- Developed responsive UI using React and Redux
- Designed database schemas for complex data relationships
- Improved API response time from 500ms to 100ms

PROJECTS
E-Commerce Platform (2023)
- Full-stack solution using React, Node.js, MongoDB
- Implemented payment integration with Stripe
- Built admin dashboard for product management
- Technologies: React, Node.js, MongoDB, AWS

AI-Powered Chatbot (2022)
- NLP-based conversational interface with 95% accuracy
- Integrated with OpenAI API for natural language processing
- Built real-time communication using WebSockets
- Technologies: Python, Flask, TensorFlow, React

Real Estate Management System (2021)
- Property listing and management platform
- Implemented map integration with Google Maps API
- Built notification system for property alerts
- Technologies: Vue.js, Node.js, PostgreSQL

EDUCATION
Bachelor of Science in Computer Science
University of Technology (2018)
GPA: 3.8/4.0

CERTIFICATIONS
- AWS Solutions Architect Associate (2022)
- Advanced JavaScript Developer (2021)
- MongoDB Developer (2020)

ADDITIONAL SKILLS
Leadership & Team Management
Agile/Scrum Methodologies
Technical Documentation
Code Architecture & Design Patterns
Problem Solving & Critical Thinking
`;

async function testResumeParsing() {
  try {
    console.log('🧪 Testing Resume Parsing\n');
    console.log('📝 Input: Sample resume text');
    console.log(`📊 Length: ${testResumeText.length} characters\n`);
    
    console.log('🔄 Parsing resume with AI...\n');
    const result = await parseResumeFile(testResumeText);
    
    console.log('✅ PARSING SUCCESSFUL!\n');
    console.log('📋 Parsed Resume Data:');
    console.log('─'.repeat(70));
    console.log(JSON.stringify(result, null, 2));
    console.log('─'.repeat(70));
    
    // Verify key data was extracted
    console.log('\n✨ Extracted Data Summary:');
    console.log(`  👤 Name: ${result.name || 'N/A'}`);
    console.log(`  📧 Contact: ${result.contact || 'N/A'}`);
    console.log(`  🎓 Education: ${result.education?.length || 0} entries`);
    console.log(`  💼 Experience: ${result.experience?.length || 0} entries`);
    console.log(`  🔧 Skills: ${result.skills?.length || 0} skills`);
    console.log(`  📌 Certifications: ${result.certifications?.length || 0} certs`);
    console.log(`  🚀 Projects: ${result.projects?.length || 0} projects`);
    
    // Detailed skills listing
    if (result.skills && result.skills.length > 0) {
      console.log('\n📌 Sample Skills:');
      result.skills.slice(0, 5).forEach(skill => {
        console.log(`  ✓ ${skill}`);
      });
      if (result.skills.length > 5) {
        console.log(`  ... and ${result.skills.length - 5} more`);
      }
    }
    
    // Detailed projects listing
    if (result.projects && result.projects.length > 0) {
      console.log('\n🚀 Projects:');
      result.projects.forEach((project, idx) => {
        console.log(`  ${idx + 1}. ${project.name || 'Unnamed'}`);
        if (project.technologies) {
          console.log(`     Tech: ${project.technologies}`);
        }
      });
    }
    
    console.log('\n✅ Test completed successfully!');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('\nFull error:');
    console.error(error);
    process.exit(1);
  }
}

// Run test
testResumeParsing();
