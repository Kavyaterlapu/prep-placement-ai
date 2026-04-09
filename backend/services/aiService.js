/**
 * OpenRouter AI Service
 * Handles all AI operations: resume parsing, question generation, answer evaluation, roadmap generation
 */

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

async function callOpenRouter(messages, maxTokens = 4000) {
  const res = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'HTTP-Referer': 'http://localhost:3000',
      'X-Title': 'PrepAI Interview Platform',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.0-flash-001',
      messages,
      max_tokens: maxTokens,
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`OpenRouter API error (${res.status}): ${errBody}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty response from AI');
  return content;
}

function extractJSON(text) {
  // Try to find JSON block in markdown code fences first
  const fenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (fenceMatch) {
    return JSON.parse(fenceMatch[1].trim());
  }
  // Otherwise try to parse the whole thing
  // Find first { or [ and last } or ]
  const start = text.search(/[\[{]/);
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (start !== -1 && end !== -1) {
    return JSON.parse(text.slice(start, end + 1));
  }
  return JSON.parse(text);
}

function normalizeGeneratedQuestions(questions = []) {
  return questions.slice(0, 10).map((question, index) => {
    const hasOptions = Array.isArray(question.options) && question.options.length > 0;
    const fallbackFormat = index < 5 ? 'written' : 'mcq';
    const format = question.format || (hasOptions ? 'mcq' : fallbackFormat);

    return {
      id: question.id || `q${index + 1}`,
      text: question.text || `Question ${index + 1}`,
      type: question.type || (format === 'mcq' ? 'Technical' : 'Project'),
      format,
      difficulty: question.difficulty || 'Medium',
      hint: question.hint || '',
      expectedApproach: question.expectedApproach || '',
      options: format === 'mcq' ? (Array.isArray(question.options) ? question.options.slice(0, 4) : []) : [],
      correctAnswer: format === 'mcq' ? (question.correctAnswer || '') : '',
      explanation: format === 'mcq' ? (question.explanation || '') : '',
    };
  });
}

// ─── 1a. Validate Resume File (PDF/Word) ───
export async function validateResumeFile(extractedText) {
  // extractedText is the result of extractTextFromDocument()
  if (!extractedText || extractedText.trim().length < 50) {
    return {
      isResume: false,
      confidence: 0,
      reason: 'Document is empty or too short to be a valid resume.'
    };
  }

  const messages = [
    {
      role: 'system',
      content: `You are a document classifier. Your ONLY job is to determine whether the given text is a professional resume/CV or not. Return ONLY valid JSON, no extra text.`
    },
    {
      role: 'user',
      content: `Analyze the following text and determine if it is a genuine professional resume or CV.

A valid resume typically contains MOST of these:
- A person's name
- Contact information (email, phone, LinkedIn)
- Education history
- Work experience or internships
- Skills or technical skills
- Projects or certifications

The document is NOT a resume if it is:
- Random text, gibberish, or lorem ipsum
- An essay, article, or blog post
- Source code or programming output
- A letter, email, or chat conversation
- Any other non-resume document

Return JSON:
{
  "isResume": true or false,
  "confidence": 0-100,
  "reason": "Brief explanation of why it is or isn't a resume"
}

Text to analyze:
${extractedText.slice(0, 4000)}`
    }
  ];

  const raw = await callOpenRouter(messages, 500);
  return extractJSON(raw);
}

// ─── 1b. Validate Resume Text (Fallback) ───
export async function validateResume(resumeText) {
  const messages = [
    {
      role: 'system',
      content: `You are a document classifier. Your ONLY job is to determine whether the given text is a professional resume/CV or not. Return ONLY valid JSON, no extra text.`
    },
    {
      role: 'user',
      content: `Analyze the following text and determine if it is a genuine professional resume or CV.

A valid resume typically contains MOST of these:
- A person's name
- Contact information (email, phone, LinkedIn)
- Education history
- Work experience or internships
- Skills or technical skills
- Projects or certifications

The document is NOT a resume if it is:
- Random text, gibberish, or lorem ipsum
- An essay, article, or blog post
- Source code or programming output
- A letter, email, or chat conversation
- Any other non-resume document

Return JSON:
{
  "isResume": true or false,
  "confidence": 0-100,
  "reason": "Brief explanation of why it is or isn't a resume"
}

Text to analyze:
${resumeText.slice(0, 3000)}`
    }
  ];

  const raw = await callOpenRouter(messages, 500);
  return extractJSON(raw);
}

// ─── 1b. Parse Resume File (PDF/Word) ───
export async function parseResumeFile(extractedText) {
  // extractedText is the result of extractTextFromDocument()
  if (!extractedText || extractedText.trim().length < 50) {
    return { name: "Candidate", education: [], experience: [], skills: [], projects: [] };
  }

  const messages = [
    {
      role: 'system',
      content: `You are a professional resume parser. Extract structured data from the resume text provided. Return ONLY valid JSON, no extra text.`
    },
    {
      role: 'user',
      content: `Parse the following resume and extract the data in this exact JSON format:
{
  "name": "Full Name",
  "contact": {
    "email": "email@example.com",
    "phone": "+1 234 567 890",
    "linkedin": "linkedin.com/in/username"
  },
  "education": [
    {
      "degree": "Degree Name",
      "institution": "University Name",
      "year": "Year",
      "cgpa": "CGPA or GPA if mentioned"
    }
  ],
  "experience": [
    {
      "role": "Job Title",
      "company": "Company Name",
      "duration": "Start - End",
      "description": "Brief description of responsibilities"
    }
  ],
  "skills": ["Skill1", "Skill2", "Skill3"],
  "certifications": ["Cert1", "Cert2"],
  "projects": [
    {
      "name": "Project Name",
      "description": "Brief project description",
      "technologies": ["Tech1", "Tech2"]
    }
  ]
}

If any field is not found in the resume, use an empty string or empty array. Extract as many skills and projects as possible.

Resume text:
${extractedText}`
    }
  ];

  const raw = await callOpenRouter(messages, 3000);
  return extractJSON(raw);
}

// ─── 1c. Parse Resume Text (Fallback) ───
export async function parseResume(resumeText) {
  // If we get an unreadable PDF/Word placeholder, skip AI entirely to save tokens
  if (resumeText.includes('PDF or Word document detected') || resumeText.includes('PDF format detected') || resumeText.startsWith('%PDF')) {
    return { name: "Candidate", education: [], experience: [], skills: [], projects: [] };
  }

  // Step 1: Validate that the document is actually a resume
  const validation = await validateResume(resumeText);
  if (!validation.isResume || validation.confidence < 40) {
    throw new Error(
      `This doesn't appear to be a resume. ${validation.reason || 'Please upload a valid resume file (PDF, DOCX, or TXT).'}`
    );
  }

  // Step 2: Parse the validated resume
  const messages = [
    {
      role: 'system',
      content: `You are a professional resume parser. Extract structured data from the resume text provided. Return ONLY valid JSON, no extra text.`
    },
    {
      role: 'user',
      content: `Parse the following resume and extract the data in this exact JSON format:
{
  "name": "Full Name",
  "contact": {
    "email": "email@example.com",
    "phone": "+1 234 567 890",
    "linkedin": "linkedin.com/in/username"
  },
  "education": [
    {
      "degree": "Degree Name",
      "institution": "University Name",
      "year": "Year",
      "cgpa": "CGPA or GPA if mentioned"
    }
  ],
  "experience": [
    {
      "role": "Job Title",
      "company": "Company Name",
      "duration": "Start - End",
      "description": "Brief description of responsibilities"
    }
  ],
  "skills": ["Skill1", "Skill2", "Skill3"],
  "certifications": ["Cert1", "Cert2"],
  "projects": [
    {
      "name": "Project Name",
      "description": "Brief project description",
      "technologies": ["Tech1", "Tech2"]
    }
  ]
}

If any field is not found in the resume, use an empty string or empty array. Extract as many skills as possible.

Resume text:
${resumeText}`
    }
  ];

  const raw = await callOpenRouter(messages, 3000);
  return extractJSON(raw);
}

// ─── 2. Generate Questions ───
export async function generateQuestions(candidateProfile, company) {
  const skills = candidateProfile?.skills?.join(', ') || 'General programming';
  const experience = candidateProfile?.experience?.map(e => `${e.role} at ${e.company}`).join('; ') || 'No prior experience';
  const projects = candidateProfile?.projects?.map(p => 
    `${p.name}: ${p.description} (Technologies: ${p.technologies?.join(', ') || 'N/A'})`
  ).join('\n    ') || 'No projects listed';

  const messages = [
    {
      role: 'system',
      content: `You are a senior technical interviewer at ${company}. You must generate interview questions that are specific to the candidate's skills AND projects. Return ONLY valid JSON, no extra text.`
    },
    {
      role: 'user',
      content: `Generate exactly 10 interview questions for a candidate applying to **${company}**.

Candidate Profile:
- Skills: ${skills}
- Experience: ${experience}
- Projects:
    ${projects}

Requirements:
- Generate questions STRICTLY based on the candidate's skills and projects listed above
- Questions q1 to q5 must be long-form "written" questions focused on projects and technical depth.
- At least 3 of q1 to q5 must directly reference the candidate's actual projects.
- Questions q6 to q10 must be "mcq" questions with exactly 4 options each.
- The MCQ questions should be a mix of technical, aptitude, behavioral scenario, and HR/company-fit topics.
- Technical questions should also align with ${company}'s known interview style.
- Vary difficulty across the full set: 3 Easy, 4 Medium, 3 Hard.
- Every question must include a hint and the expected approach.
- For written questions, set "options" to [] and "correctAnswer" and "explanation" to empty strings.
- For MCQ questions, include:
  - "options": an array of exactly 4 options
  - "correctAnswer": the exact option string that is correct
  - "explanation": a short explanation of why that option is best
- Use "format" as either "written" or "mcq".
- Use "type" values such as "Project", "Technical", "Behavioral", "HR", or "Aptitude".

Return as JSON array:
[
  {
    "id": "q1",
    "text": "The full question text",
    "type": "Project|Technical|Behavioral|HR|Aptitude",
    "format": "written|mcq",
    "difficulty": "Easy|Medium|Hard",
    "hint": "A helpful hint for the candidate",
    "expectedApproach": "What a good answer should cover",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": "Option B",
    "explanation": "Why this option is correct"
  }
]`
    }
  ];

  const raw = await callOpenRouter(messages, 4000);
  return normalizeGeneratedQuestions(extractJSON(raw));
}

// ─── 3. Evaluate Answers ───
export async function evaluateAnswers(questions, answers, company, resumeData) {
  const qaPairs = questions.map((q, i) => ({
    id: q.id,
    question: q.text,
    format: q.format || 'written',
    type: q.type,
    difficulty: q.difficulty,
    expectedApproach: q.expectedApproach || '',
    options: Array.isArray(q.options) ? q.options : [],
    correctAnswer: q.correctAnswer || '',
    explanation: q.explanation || '',
    candidateAnswer: answers[q.id] || '(No answer provided)',
  }));

  const messages = [
    {
      role: 'system',
      content: `You are a senior interviewer at ${company}. Evaluate the candidate's answers thoroughly and provide detailed, constructive feedback. Be honest but encouraging. Return ONLY valid JSON, no extra text.`
    },
    {
      role: 'user',
      content: `Evaluate these interview answers for a ${company} position.

Candidate Skills: ${resumeData?.skills?.join(', ') || 'Not provided'}

Questions and Answers:
${JSON.stringify(qaPairs, null, 2)}

For each answer, provide:
1. A score out of 100
2. Detailed qualitative feedback
3. An IMPROVED version of their answer

Scoring rules:
- For "written" questions, score based on accuracy, depth, structure, and relevance to the candidate's projects/skills.
- For "mcq" questions, compare candidateAnswer with correctAnswer.
- If an MCQ answer is correct, score it high and briefly explain why it was correct.
- If an MCQ answer is wrong, explain why it was wrong, mention the correct answer, and use improvedAnswer to show the correct option plus a short explanation.
- If no answer was provided, score low and explain what was missing.

Also provide:
- Overall score (average)
- Readiness tier: "Tier 1 - Interview Ready" (80+), "Tier 2 - Almost There" (60-79), "Tier 3 - Needs Practice" (<60)
- Section scores for Technical, Behavioral, HR, Aptitude, and Project wherever applicable
- List of strengths (things the candidate did well)
- List of weaknesses (areas needing improvement)

Return as JSON:
{
  "overallScore": 85,
  "readinessTier": "Tier 1 - Interview Ready",
  "sectionScores": {
    "Technical": 88,
    "Behavioral": 82,
    "HR": 90,
    "Project": 86,
    "Aptitude": 80
  },
  "strengths": ["Clear communication", "Strong technical depth in React"],
  "weaknesses": ["Needs more system design knowledge", "Could use STAR method better"],
  "feedback": [
    {
      "questionId": "q1",
      "score": 85,
      "qualitativeFeedback": "Detailed feedback here...",
      "improvedAnswer": "Here is what an ideal answer would look like..."
    }
  ]
}`
    }
  ];

  const raw = await callOpenRouter(messages, 6000);
  return extractJSON(raw);
}

// ─── 4. Generate Roadmap ───
export async function generateRoadmap(evaluation, resumeData, yearOfStudy, company) {
  const messages = [
    {
      role: 'system',
      content: `You are a career mentor and interview preparation coach. Create a personalized, actionable roadmap. Return ONLY valid JSON, no extra text.`
    },
    {
      role: 'user',
      content: `Create a personalized interview preparation roadmap. The length of the roadmap MUST be based on the student's Year of Study (${yearOfStudy}). A 1st/2nd-year student should get a broader multi-month roadmap, while a final-year student should get a concise multi-week sprint.

Context:
- Target Company: ${company}
- Year of Study: ${yearOfStudy}
- Current Skills: ${resumeData?.skills?.join(', ') || 'Not provided'}
- Overall Score: ${evaluation.overallScore}/100
- Strengths: ${evaluation.strengths?.join(', ') || 'None identified'}
- Weaknesses: ${evaluation.weaknesses?.join(', ') || 'None identified'}
- Section Scores: Technical: ${evaluation.sectionScores?.Technical || 'N/A'}, Project: ${evaluation.sectionScores?.Project || 'N/A'}, Behavioral: ${evaluation.sectionScores?.Behavioral || 'N/A'}, HR: ${evaluation.sectionScores?.HR || 'N/A'}, Aptitude: ${evaluation.sectionScores?.Aptitude || 'N/A'}

Requirements:
- Tailor the roadmap length and pacing explicitly to the student's year of study (${yearOfStudy})
- Break the timeline into logical phases with appropriate labels (e.g., "Week 1", "Month 1", etc.)
- Focus MORE on weak areas, less on strengths
- Each phase should have clear, specific tasks
- Include free resources (YouTube channels, documentation, platforms)
- Be specific — don't give vague advice
- Include daily time commitment recommendations

Return as JSON:
{
  "summary": "A 2-3 sentence overall assessment of where the candidate stands",
  "strengthAreas": [
    { "area": "React Development", "detail": "Why this is a strength" }
  ],
  "improvementAreas": [
    { "area": "System Design", "detail": "Why this needs work and specific gaps" }
  ],
  "timeline": [
    {
      "period": "Label for the time period (e.g., 'Week 1', 'Month 1-2')",
      "theme": "Phase theme/focus",
      "dailyHours": 2,
      "tasks": [
        {
          "task": "Specific task description",
          "resources": ["Resource 1 with URL", "Resource 2"],
          "priority": "High|Medium|Low"
        }
      ]
    }
  ],
  "finalTips": ["Tip 1", "Tip 2", "Tip 3"]
}`
    }
  ];

  const raw = await callOpenRouter(messages, 6000);
  return extractJSON(raw);
}
