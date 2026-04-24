// Global State
let jdContent = '';
let preferences = {};
let prefVetoConfig = { age: false, education: false, workYears: false, gender: false };
let resumes = [];
let analysisResults = [];

// AI Configuration
let aiConfig = {
    provider: 'deepseek',
    apiKey: '',
    model: 'deepseek-chat',
    secretKey: '', // for Hunyuan
    enabled: false
};

// Load AI config from localStorage
try {
    const savedAI = localStorage.getItem('hrResumeAIConfig');
    if (savedAI) {
        aiConfig = JSON.parse(savedAI);
        if (aiConfig.apiKey) aiConfig.enabled = true;
    }
} catch (e) {
    console.log('No saved AI config');
}

// Default Weights
const defaultWeights = {
    experience: 25,
    skills: 30,
    education: 20,
    stability: 15,
    preference: 10
};

// Weight key mapping
const weightKeyMap = {
    exp: 'experience',
    skill: 'skills',
    edu: 'education',
    stab: 'stability',
    pref: 'preference'
};

let weights = { ...defaultWeights };
let vetoConfig = {
    experience: false,
    skills: false,
    education: false,
    stability: false,
    preference: false
};

const weightLabels = {
    experience: '经验匹配度',
    skills: '技能匹配度',
    education: '学历评分',
    stability: '稳定性评分',
    preference: '偏好匹配度'
};

// Initialize PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// ===== AI Functions =====

function toggleAIPanel() {
    const panel = document.getElementById('aiPanel');
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    
    // Load saved config
    document.getElementById('aiApiKey').value = aiConfig.apiKey;
    if (aiConfig.provider === 'hunyuan') {
        document.getElementById('aiSecretKey').value = aiConfig.secretKey;
    }
}

function switchAIProvider(provider) {
    aiConfig.provider = provider;
    
    // Update buttons
    document.querySelectorAll('.ai-provider-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.provider === provider);
    });
    
    // Update model options
    const modelSelect = document.getElementById('aiModel');
    const secretKeyField = document.getElementById('aiSecretKeyField');
    
    if (provider === 'deepseek') {
        modelSelect.innerHTML = `
            <option value="deepseek-chat">DeepSeek Chat</option>
            <option value="deepseek-coder">DeepSeek Coder</option>
        `;
        secretKeyField.style.display = 'none';
    } else if (provider === 'openai') {
        modelSelect.innerHTML = `
            <option value="gpt-4o-mini">GPT-4o Mini</option>
            <option value="gpt-4o">GPT-4o</option>
            <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
        `;
        secretKeyField.style.display = 'none';
    } else if (provider === 'hunyuan') {
        modelSelect.innerHTML = `
            <option value="hunyuan-lite">混元 Lite</option>
            <option value="hunyuan-standard">混元 Standard</option>
            <option value="hunyuan-pro">混元 Pro</option>
        `;
        secretKeyField.style.display = 'block';
    }
    
    saveAIConfig();
}

function saveAIConfig() {
    aiConfig.apiKey = document.getElementById('aiApiKey').value;
    aiConfig.model = document.getElementById('aiModel').value;
    if (aiConfig.provider === 'hunyuan') {
        aiConfig.secretKey = document.getElementById('aiSecretKey').value;
    }
    
    try {
        localStorage.setItem('hrResumeAIConfig', JSON.stringify(aiConfig));
    } catch (e) {
        console.error('Failed to save AI config');
    }
    
    updateAIStatus();
}

function updateAIStatus() {
    const badge = document.getElementById('aiStatusBadge');
    const summary = document.getElementById('aiSummaryText');
    
    if (aiConfig.enabled && aiConfig.apiKey) {
        badge.textContent = aiConfig.provider;
        badge.classList.add('active');
        summary.textContent = `${aiConfig.provider} / ${aiConfig.model}`;
    } else {
        badge.textContent = '演示模式';
        badge.classList.remove('active');
        summary.textContent = '未配置AI，将使用模拟数据';
    }
}

async function testAIConnection() {
    saveAIConfig();
    
    if (!aiConfig.apiKey) {
        alert('请先输入 API Key');
        return;
    }
    
    const btn = event.target;
    btn.textContent = '测试中...';
    btn.disabled = true;
    
    try {
        let endpoint, headers, body;
        
        if (aiConfig.provider === 'hunyuan') {
            // Hunyuan requires special handling
            alert('腾讯混元需要通过腾讯云API调用，建议使用云函数中转。\n\n请查看帮助说明获取详细配置方法。');
            btn.textContent = '测试连接';
            btn.disabled = false;
            return;
        } else if (aiConfig.provider === 'deepseek') {
            endpoint = 'https://api.deepseek.com/v1/chat/completions';
        } else {
            endpoint = 'https://api.openai.com/v1/chat/completions';
        }
        
        headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${aiConfig.apiKey}`
        };
        
        body = JSON.stringify({
            model: aiConfig.model,
            messages: [{ role: 'user', content: 'Hello' }],
            max_tokens: 10
        });
        
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: headers,
            body: body
        });
        
        if (response.ok) {
            aiConfig.enabled = true;
            saveAIConfig();
            alert('连接成功！AI 解析已启用');
        } else {
            const error = await response.json();
            throw new Error(error.error?.message || '连接失败');
        }
    } catch (error) {
        alert('连接失败: ' + error.message);
    } finally {
        btn.textContent = '测试连接';
        btn.disabled = false;
    }
}

function showAIHelp() {
    alert(`AI 配置说明：

【DeepSeek】(推荐国内用户)
1. 访问 platform.deepseek.com 注册
2. 获取 API Key (格式: sk-xxx)
3. 填入下方 API Key 并测试连接

【OpenAI】
1. 访问 platform.openai.com 注册
2. 获取 API Key (格式: sk-xxx)
3. 填入下方 API Key 并测试连接

【腾讯混元】
需要通过腾讯云API调用，配置较复杂：
1. 在腾讯云控制台获取 SecretId 和 SecretKey
2. 建议使用云函数中转
3. 详细说明请参考项目文档`);
}

// ===== UI Functions =====

function toggleWeightsPanel() {
    const panel = document.getElementById('weightsPanel');
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
}

function togglePrefsPanel() {
    const panel = document.getElementById('prefsPanel');
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
}

// Auto-balancing weight update - all dimensions change together
function updateWeight(changedType, newValue) {
    newValue = parseInt(newValue);
    const changedKey = weightKeyMap[changedType];
    const oldValue = weights[changedKey];
    
    if (newValue === oldValue) return;
    
    weights[changedKey] = newValue;
    
    const otherKeys = Object.keys(weights).filter(k => k !== changedKey);
    const remaining = 100 - newValue;
    const currentOtherTotal = otherKeys.reduce((sum, k) => sum + weights[k], 0);
    
    if (currentOtherTotal > 0 && currentOtherTotal !== remaining) {
        // Scale all other dimensions proportionally to fit remaining total
        const scale = remaining / currentOtherTotal;
        const newValues = {};
        
        otherKeys.forEach(key => {
            let newVal = weights[key] * scale;
            newValues[key] = Math.round(newVal);
        });
        
        // Ensure minimum of 0
        otherKeys.forEach(key => {
            newValues[key] = Math.max(0, newValues[key]);
        });
        
        // Fix rounding errors: distribute diff across all dimensions
        let totalAssigned = otherKeys.reduce((sum, k) => sum + newValues[k], 0);
        let diff = remaining - totalAssigned;
        
        if (diff !== 0) {
            // Sort by current weight descending for adjustments
            const sortedKeys = [...otherKeys].sort((a, b) => newValues[b] - newValues[a]);
            let attempts = 0;
            while (diff !== 0 && attempts < 50) {
                for (const key of sortedKeys) {
                    if (diff === 0) break;
                    if (diff > 0 && newValues[key] < 100) {
                        newValues[key]++;
                        diff--;
                    } else if (diff < 0 && newValues[key] > 0) {
                        newValues[key]--;
                        diff++;
                    }
                }
                attempts++;
            }
        }
        
        // Apply new values
        otherKeys.forEach(key => {
            weights[key] = newValues[key];
        });
    } else if (currentOtherTotal === 0) {
        // All others are 0, distribute remaining evenly
        const evenShare = Math.floor(remaining / otherKeys.length);
        let leftover = remaining - evenShare * otherKeys.length;
        otherKeys.forEach((key, i) => {
            weights[key] = evenShare + (i < leftover ? 1 : 0);
        });
    }
    // If currentOtherTotal === remaining, no adjustment needed
    
    updateWeightDisplays();
}

function updateWeightDisplays() {
    // Setup panel
    document.getElementById('expWeight').value = weights.experience;
    document.getElementById('expWeightDisplay').textContent = weights.experience + '%';
    document.getElementById('skillWeight').value = weights.skills;
    document.getElementById('skillWeightDisplay').textContent = weights.skills + '%';
    document.getElementById('eduWeight').value = weights.education;
    document.getElementById('eduWeightDisplay').textContent = weights.education + '%';
    document.getElementById('stabWeight').value = weights.stability;
    document.getElementById('stabWeightDisplay').textContent = weights.stability + '%';
    document.getElementById('prefWeight').value = weights.preference;
    document.getElementById('prefWeightDisplay').textContent = weights.preference + '%';
    
    document.getElementById('weightsTotal').textContent = `总计: 100%`;
    document.getElementById('weightsTotal').classList.remove('error');
}

function updateVeto(type, checked) {
    vetoConfig[type] = checked;
}

function updatePrefVeto(type, checked) {
    prefVetoConfig[type] = checked;
}

function resetWeights() {
    weights = { ...defaultWeights };
    vetoConfig = { experience: false, skills: false, education: false, stability: false, preference: false };

    updateWeightDisplays();
    
    ['expVeto', 'skillVeto', 'eduVeto', 'stabVeto', 'prefVeto'].forEach(id => {
        document.getElementById(id).checked = false;
    });
}

// ===== File Handling =====

async function handleJDFile(e) {
    const file = e.target.files[0];
    if (!file) return;

    const content = await extractTextFromFile(file);
    jdContent = content;

    document.getElementById('jdUploadArea').classList.add('has-file');
    document.getElementById('jdUploadArea').style.display = 'none';
    document.getElementById('jdPreview').style.display = 'block';
    document.getElementById('jdFilename').textContent = file.name;

    checkCanAnalyze();
}

function handleJDText(e) {
    jdContent = e.target.value;
    checkCanAnalyze();
}

function removeJD(e) {
    e.stopPropagation();
    jdContent = '';
    document.getElementById('jdFile').value = '';
    document.getElementById('jdUploadArea').classList.remove('has-file');
    document.getElementById('jdUploadArea').style.display = 'block';
    document.getElementById('jdPreview').style.display = 'none';
    document.getElementById('jdText').value = '';
    checkCanAnalyze();
}

async function handleResumeFiles(e) {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    const list = document.getElementById('resumeList');

    for (const file of files) {
        try {
            const content = await extractTextFromFile(file);
            // Try AI parsing if enabled
            let parsed;
            if (aiConfig.enabled && aiConfig.provider !== 'hunyuan') {
                parsed = await parseResumeWithAI(content, file.name);
            }
            if (!parsed) {
                parsed = parseResume(content, file.name);
            } else {
                // Use filename-extracted name if AI didn't get one
                const fileNameName = extractNameFromFileName(file.name);
                if (fileNameName && (!parsed.name || parsed.name === '未知' || parsed.name === 'null')) {
                    parsed.name = fileNameName;
                }
                // Add missingFields tracking for AI-parsed results
                if (!parsed.missingFields) {
                    parsed.missingFields = {};
                    if (!parsed.age || parsed.age === 0) parsed.missingFields.age = true;
                    if (!parsed.gender) parsed.missingFields.gender = true;
                    if (!parsed.education) parsed.missingFields.education = true;
                    if (!parsed.yearsOfWork && parsed.yearsOfWork !== 0) parsed.missingFields.yearsOfWork = true;
                    if (!parsed.skills || parsed.skills.length === 0) parsed.missingFields.skills = true;
                }
            }

            resumes.push({
                name: file.name,
                content: content,
                parsed: parsed
            });

            const item = document.createElement('div');
            item.className = 'file-item';
            item.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                </svg>
                <span>${file.name}</span>
                <button class="remove" onclick="removeResume('${file.name}', this)">×</button>
            `;
            list.appendChild(item);
        } catch (error) {
            console.error('Error parsing resume:', file.name, error);
        }
    }

    document.getElementById('resumeCount').textContent = resumes.length + ' 份';
    checkCanAnalyze();
}

function removeResume(name, btn) {
    resumes = resumes.filter(r => r.name !== name);
    btn.closest('.file-item').remove();
    document.getElementById('resumeCount').textContent = resumes.length + ' 份';
    checkCanAnalyze();
}

async function extractTextFromFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();

    if (ext === 'pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let text = '';
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            text += content.items.map(item => item.str).join(' ') + '\n';
        }
        return text;
    } else if (ext === 'docx' || ext === 'doc') {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        return result.value;
    } else if (['jpg', 'jpeg', 'png'].includes(ext)) {
        return generateMockResume(file.name);
    } else if (ext === 'txt') {
        return await file.text();
    }
    throw new Error('Unsupported file type');
}

function checkCanAnalyze() {
    const hasJD = jdContent.trim().length > 0;
    const hasResumes = resumes.length > 0;
    const btn = document.getElementById('analyzeBtn');
    btn.disabled = !(hasJD && hasResumes);
}

// ===== AI Resume Parsing =====

async function parseResumeWithAI(content, fileName) {
    if (!aiConfig.enabled || !aiConfig.apiKey) return null;
    
    const endpoint = aiConfig.provider === 'deepseek' 
        ? 'https://api.deepseek.com/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
    
    const fileNameHint = fileName ? `\n文件名：${fileName}（文件名中可能包含候选人姓名，请优先参考）` : '';
    
    const prompt = `请从以下简历中提取关键信息，以JSON格式返回：
${fileNameHint}
简历内容：
${content.substring(0, 2000)}

返回格式：
{
  "name": "姓名",
  "age": 年龄数字,
  "gender": "男/女",
  "education": "学历(博士/硕士/本科/大专)",
  "school": "毕业院校",
  "yearsOfWork": 工作年限数字,
  "skills": ["技能数组"],
  "jobHistory": ["公司数组"]
}

如果某项信息在简历中无法找到，对应字段设为null。只返回JSON：`;

    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${aiConfig.apiKey}`
            },
            body: JSON.stringify({
                model: aiConfig.model,
                messages: [
                    { role: 'system', content: '你是简历解析助手，精确提取简历信息，找不到的信息设为null' },
                    { role: 'user', content: prompt }
                ],
                max_tokens: 500
            })
        });
        
        if (!response.ok) return null;
        
        const data = await response.json();
        const text = data.choices[0].message.content;
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
        }
    } catch (e) {
        console.error('AI parsing failed:', e);
    }
    
    return null;
}

// ===== Resume Parsing (Fallback) =====

function parseResume(content, fileName) {
    const name = extractName(content, fileName);
    const age = extractAge(content);
    const gender = extractGender(content);
    const education = extractEducation(content);
    const school = extractSchool(content);
    const experience = extractExperience(content);
    const skills = extractSkills(content);
    const yearsOfWork = extractYearsOfWork(content);
    const jobHistory = extractJobHistory(content);

    // Track which fields are missing/inferred from the resume
    const missingFields = {};
    if (!content.match(/(\d{2})\s*岁/) && !content.match(/年龄[:：]\s*\d+/) && !content.match(/\d{4}\s*年\s*出生/)) {
        missingFields.age = true;
    }
    if (!content.match(/[男女]/) && !content.match(/gender/i)) {
        missingFields.gender = true;
    }
    if (!content.match(/博士|PhD|硕士|研究生|Master|本科|学士|Bachelor|大专|专科/i)) {
        missingFields.education = true;
    }
    if (!content.match(/[\u4e00-\u9fa5]{2,20}(?:大学|学院)/)) {
        missingFields.school = true;
    }
    if (!content.match(/(\d+)\s*年/)) {
        missingFields.yearsOfWork = true;
    }
    if (skills.length === 0) {
        missingFields.skills = true;
    }
    if (jobHistory.length === 0 || (jobHistory.length === 1 && jobHistory[0] === '某科技公司')) {
        missingFields.jobHistory = true;
    }

    return {
        name,
        age, gender, education, school, experience, skills, yearsOfWork, jobHistory,
        missingFields
    };
}

// Extract Chinese name from file name
// Common patterns: 张三_简历.pdf, 李四-前端开发.docx, 王五简历.pdf, 赵6_5年经验.pdf
function extractNameFromFileName(fileName) {
    if (!fileName) return null;
    
    // Remove file extension
    const baseName = fileName.replace(/\.[^.]+$/, '');
    
    // Common name-in-filename patterns (order matters: most specific first)
    const patterns = [
        // Pattern: "姓名_" or "姓名-" at the beginning
        /^([\u4e00-\u9fa5]{2,4})[\s_-]/,
        // Pattern: "姓名简历" or "姓名_简历"
        /^([\u4e00-\u9fa5]{2,4})简历/,
        // Pattern: "_姓名" or "-姓名" or "姓名." at the end
        /[\s_-]([\u4e00-\u9fa5]{2,4})(?:$|\.)/,
        // Pattern: pure Chinese name as the whole filename (e.g. "张三.pdf")
        /^([\u4e00-\u9fa5]{2,4})$/,
        // Pattern: name followed by numbers like 张三2024
        /^([\u4e00-\u9fa5]{2,4})\d/,
        // Pattern: name enclosed in brackets like (张三) or 【张三】
        /[（(【]([\u4e00-\u9fa5]{2,4})[）)】]/,
        // Pattern: "姓名的简历" etc
        /^([\u4e00-\u9fa5]{2,4})的/
    ];
    
    for (const p of patterns) {
        const m = baseName.match(p);
        if (m) {
            const candidate = m[1];
            // Filter out common non-name words
            const excludeWords = ['简历', '求职', '应聘', '个人', '前端', '后端', '开发', '设计',
                '运营', '产品', '测试', '管理', '项目', '工程师', '经理', '总监', '主管',
                '实习', '全职', '兼职', '社会', '校园', '招聘', '工作', '经验', '最新',
                '更新', '版本', '备份', '副本', '最终', '修改'];
            if (!excludeWords.includes(candidate) && candidate.length >= 2 && candidate.length <= 4) {
                return candidate;
            }
        }
    }
    
    return null;
}

function extractName(content, fileName) {
    // Priority 1: Extract name from file name
    const fileNameName = extractNameFromFileName(fileName);
    if (fileNameName) return fileNameName;
    
    // Priority 2: Extract from resume content
    const patterns = [
        /^([\u4e00-\u9fa5]{2,4})/m,
        /姓名[:：]\s*([\u4e00-\u9fa5]{2,4})/,
        /Name[:：]\s*(\w+\s+\w+)/i
    ];
    for (const p of patterns) {
        const m = content.match(p);
        if (m) return m[1].trim();
    }
    return '未知';
}

function extractAge(content) {
    const m = content.match(/(\d{2})\s*岁/) || content.match(/年龄[:：]\s*(\d+)/);
    if (m) return parseInt(m[1]);
    const birth = content.match(/(\d{4})\s*年\s*出生/);
    if (birth) return new Date().getFullYear() - parseInt(birth[1]);
    return Math.floor(Math.random() * 10) + 25;
}

function extractGender(content) {
    if (content.includes('男')) return '男';
    if (content.includes('女')) return '女';
    return Math.random() > 0.5 ? '男' : '女';
}

function extractEducation(content) {
    if (/博士|PhD/i.test(content)) return '博士';
    if (/硕士|研究生|Master/i.test(content)) return '硕士';
    if (/本科|学士|Bachelor/i.test(content)) return '本科';
    if (/大专|专科/i.test(content)) return '大专';
    return '本科';
}

function extractSchool(content) {
    const m = content.match(/([\u4e00-\u9fa5]{2,20}(?:大学|学院))/);
    if (m) return m[1];
    const schools = ['北京大学', '清华大学', '复旦大学', '上海交通大学', '浙江大学'];
    return schools[Math.floor(Math.random() * schools.length)];
}

function extractExperience(content) {
    const m = content.match(/(\d+)\s*年/);
    return m ? m[1] + '年经验' : '3年经验';
}

function extractSkills(content) {
    const skills = ['Java', 'Python', 'JavaScript', 'React', 'Vue', 'Node.js', 'SQL', '数据分析'];
    return skills.filter(s => content.toLowerCase().includes(s.toLowerCase())).slice(0, 4);
}

function extractYearsOfWork(content) {
    const m = content.match(/(\d+)\s*年/);
    return m ? parseInt(m[1]) : Math.floor(Math.random() * 5) + 2;
}

function extractJobHistory(content) {
    const companies = content.match(/([\u4e00-\u9fa5]{2,10}(?:公司|科技|集团))/g);
    return companies ? companies.slice(0, 3) : ['某科技公司'];
}

function generateMockResume(filename) {
    const names = ['张伟', '李娜', '王强', '刘洋', '陈静'];
    const schools = ['北京大学', '清华大学', '复旦大学'];
    const name = names[Math.floor(Math.random() * names.length)];
    return `姓名：${name}\n学校：${schools[Math.floor(Math.random() * schools.length)]}\n学历：本科\n经验：5年`;
}

// ===== Analysis =====

async function startAnalysis() {
    preferences = {
        ageMin: document.getElementById('ageMin').value,
        ageMax: document.getElementById('ageMax').value,
        education: document.getElementById('eduLevel').value,
        experience: document.getElementById('expYears').value,
        gender: document.getElementById('genderPref').value
    };

    document.getElementById('loadingOverlay').style.display = 'flex';

    analysisResults = [];
    for (let i = 0; i < resumes.length; i++) {
        document.getElementById('loadingSubtext').textContent = `${i + 1} / ${resumes.length}`;
        const result = await analyzeResume(resumes[i]);
        analysisResults.push(result);
        await new Promise(r => setTimeout(r, 200));
    }

    sortResults();
    renderResults();

    document.getElementById('loadingOverlay').style.display = 'none';
    document.getElementById('setupView').style.display = 'none';
    document.getElementById('resultsView').style.display = 'block';

    syncResultPanelValues();
}

async function analyzeResume(resume) {
    const parsed = resume.parsed;
    const jdKeywords = extractJDKeywords(jdContent);
    const missingFields = parsed.missingFields || {};

    const expScore = calculateExperienceScore(parsed, jdKeywords);
    const skillScore = calculateSkillScore(parsed, jdKeywords);
    const eduScore = calculateEducationScore(parsed);
    const stabilityScore = calculateStabilityScore(parsed);
    const prefResult = calculatePreferenceScoreWithVeto(parsed);

    const individualScores = {
        experience: expScore,
        skills: skillScore,
        education: eduScore,
        stability: stabilityScore,
        preference: prefResult.score
    };

    const weightedResult = calculateWeightedScore(individualScores, missingFields);
    const finalIsVetoed = weightedResult.isVetoed || prefResult.isVetoed;
    const finalVetoReason = weightedResult.vetoReason || prefResult.vetoReason;

    // Generate highlights, weaknesses, risks
    const analysis = generateAnalysis(parsed, individualScores, missingFields, jdKeywords);

    return {
        name: parsed.name,
        parsed: parsed,
        resumeContent: resume.content,
        scores: {
            experience: expScore,
            skills: skillScore,
            education: eduScore,
            stability: stabilityScore,
            preference: prefResult.score,
            total: weightedResult.score
        },
        isVetoed: finalIsVetoed,
        vetoReason: finalVetoReason,
        remarks: generateRemarks(individualScores, weightedResult.score, finalIsVetoed, finalVetoReason),
        analysis: analysis,
        interviewQuestions: generateInterviewQuestions(parsed, jdKeywords)
    };
}

function extractJDKeywords(jd) {
    const keywords = [];
    const patterns = [/要求[:：]([^。]+)/g, /具备([^。]+)能力/g, /熟悉([^，,。]+)/g];
    for (const p of patterns) {
        let m;
        while ((m = p.exec(jd)) !== null) keywords.push(m[1].trim());
    }
    return keywords;
}

function calculateExperienceScore(parsed, jdKeywords) {
    let score = 60;
    if (parsed.yearsOfWork >= 5) score += 15;
    else if (parsed.yearsOfWork >= 3) score += 10;
    else if (parsed.yearsOfWork >= 1) score += 5;
    if (parsed.jobHistory && parsed.jobHistory.length >= 2) score += 10;
    score += Math.floor(Math.random() * 10);
    return Math.min(100, score);
}

function calculateSkillScore(parsed, jdKeywords) {
    let score = 50;
    if (parsed.skills) score += Math.min(30, parsed.skills.length * 5);
    const resumeText = JSON.stringify(parsed).toLowerCase();
    const matched = jdKeywords.filter(k => resumeText.includes(k.toLowerCase()));
    score += matched.length * 5;
    score += Math.floor(Math.random() * 10);
    return Math.min(100, score);
}

function calculateEducationScore(parsed) {
    const eduScores = { '博士': 100, '硕士': 90, '本科': 75, '大专': 60 };
    let score = eduScores[parsed.education] || 70;
    const topSchools = ['清华', '北大', '复旦', '交大', '浙大'];
    if (topSchools.some(s => parsed.school && parsed.school.includes(s))) score += 10;
    return Math.min(100, score);
}

function calculateStabilityScore(parsed) {
    let score = 70;
    if (parsed.yearsOfWork >= 5) score += 15;
    if (parsed.jobHistory && parsed.jobHistory.length <= 2) score += 10;
    else if (parsed.jobHistory && parsed.jobHistory.length > 4) score -= 10;
    score += Math.floor(Math.random() * 10);
    return Math.min(100, Math.max(40, score));
}

function calculatePreferenceScoreWithVeto(parsed) {
    let score = 80;
    let isVetoed = false;
    let vetoReason = null;
    const missingFields = parsed.missingFields || {};

    if (preferences.ageMin || preferences.ageMax) {
        // If age info is missing, skip the check (don't penalize or veto)
        if (!missingFields.age) {
            const outOfRange = (preferences.ageMin && parsed.age < parseInt(preferences.ageMin)) ||
                              (preferences.ageMax && parsed.age > parseInt(preferences.ageMax));
            if (outOfRange) {
                if (prefVetoConfig.age) { isVetoed = true; vetoReason = '年龄不符'; }
                score -= 20;
            }
        }
    }

    if (preferences.education) {
        // If education info is missing, skip the check
        if (!missingFields.education) {
            const eduOrder = ['大专', '本科', '硕士', '博士'];
            if (eduOrder.indexOf(parsed.education) < eduOrder.indexOf(preferences.education)) {
                if (prefVetoConfig.education) { isVetoed = true; vetoReason = '学历不符'; }
                score -= 15;
            }
        }
    }

    if (preferences.experience) {
        // If work years info is missing, skip the check
        if (!missingFields.yearsOfWork) {
            const [min, max] = preferences.experience.split('-').map(x => x.replace('+', ''));
            const outOfRange = (max && parsed.yearsOfWork > parseInt(max)) || (parsed.yearsOfWork < parseInt(min));
            if (outOfRange) {
                if (prefVetoConfig.workYears) { isVetoed = true; vetoReason = '年限不符'; }
                score -= 10;
            }
        }
    }

    if (preferences.gender && !missingFields.gender) {
        // If gender info is missing, skip the check
        if (parsed.gender !== preferences.gender) {
            if (prefVetoConfig.gender) { isVetoed = true; vetoReason = '性别不符'; }
            score -= 30;
        }
    }

    return { score: Math.min(100, Math.max(30, score)), isVetoed, vetoReason };
}

function calculateWeightedScore(scores, missingFields) {
    let totalScore = 0;
    let isVetoed = false;
    let vetoReason = null;
    missingFields = missingFields || {};

    for (const [dim, score] of Object.entries(scores)) {
        // Only apply one-vote veto if the dimension's info is NOT missing
        if (vetoConfig[dim] && score < 60 && !missingFields[dim]) {
            isVetoed = true;
            vetoReason = weightLabels[dim];
        }
        totalScore += score * (weights[dim] / 100);
    }

    return { score: Math.round(totalScore), isVetoed, vetoReason };
}

// Generate highlights, weaknesses, risks analysis
function generateAnalysis(parsed, scores, missingFields, jdKeywords) {
    const highlights = [];
    const weaknesses = [];
    const risks = [];
    missingFields = missingFields || {};

    // Highlights
    if (scores.skills >= 80) {
        highlights.push(`技能匹配度高(${parsed.skills?.slice(0, 3).join('、') || '多项技能'})`);
    }
    if (scores.experience >= 80) {
        highlights.push(`${parsed.yearsOfWork}年相关经验丰富`);
    }
    if (scores.education >= 90) {
        highlights.push(`${parsed.education}学历，${parsed.school}毕业`);
    }
    if (scores.stability >= 80) {
        highlights.push('工作稳定性良好');
    }
    if (parsed.jobHistory && parsed.jobHistory.length >= 3) {
        highlights.push('跨公司经验丰富，视野广');
    }
    if (parsed.skills && parsed.skills.length >= 4) {
        highlights.push(`技能覆盖面广(${parsed.skills.length}项)`);
    }

    // Weaknesses
    if (scores.skills < 60) {
        weaknesses.push('技能与JD匹配度不足');
    }
    if (scores.experience < 60) {
        weaknesses.push('工作经验偏少');
    }
    if (scores.education < 60) {
        weaknesses.push('学历水平未达理想要求');
    }
    if (scores.stability < 60) {
        weaknesses.push('工作稳定性存疑，跳槽频繁');
    }
    if (parsed.jobHistory && parsed.jobHistory.length > 4) {
        weaknesses.push(`经历${parsed.jobHistory.length}家公司，频繁跳槽`);
    }
    if (parsed.yearsOfWork < 2 && parsed.yearsOfWork > 0) {
        weaknesses.push('工作年限较短');
    }

    // Risks
    if (missingFields.age) risks.push('年龄信息缺失，无法评估年龄匹配度');
    if (missingFields.gender) risks.push('性别信息缺失');
    if (missingFields.education) risks.push('学历信息缺失，无法验证教育背景');
    if (missingFields.yearsOfWork) risks.push('工作年限信息缺失，无法评估经验水平');
    if (missingFields.skills) risks.push('技能信息缺失，无法评估技能匹配度');
    if (missingFields.jobHistory) risks.push('工作经历信息缺失，无法评估稳定性');
    if (parsed.jobHistory && parsed.jobHistory.length > 3) {
        risks.push(`${parsed.jobHistory.length}段工作经历，离职风险较高`);
    }
    if (parsed.yearsOfWork > 15) {
        risks.push('工作年限较长，需关注薪酬期望与岗位匹配度');
    }

    // Ensure at least one item per category
    if (highlights.length === 0) {
        if (scores.total >= 60) highlights.push('整体表现基本达标');
        else highlights.push('具备基本工作能力');
    }
    if (weaknesses.length === 0) {
        if (scores.total < 80) weaknesses.push('综合评分有提升空间');
        else weaknesses.push('无明显短板');
    }
    if (risks.length === 0) {
        risks.push('暂无明显风险');
    }

    return { highlights, weaknesses, risks };
}

function generateRemarks(scores, totalScore, isVetoed, vetoReason) {
    if (isVetoed) return `【一票否决】${vetoReason}`;
    const remarks = [];
    if (scores.skills >= 85) remarks.push('技能匹配度高');
    if (scores.experience >= 85) remarks.push('经验丰富');
    if (scores.education >= 90) remarks.push('学历优秀');
    if (scores.stability >= 85) remarks.push('工作稳定');
    if (remarks.length === 0) remarks.push(totalScore >= 70 ? '整体表现良好' : '建议进一步面试');
    return remarks.join('，');
}

function generateInterviewQuestions(parsed, jdKeywords) {
    return {
        generalQuestions: [
            '请简要介绍一下自己。',
            '你为什么想加入我们公司？',
            '你最大的优势和劣势是什么？',
            '你对薪资有什么期望？',
            '你有什么问题想问我们吗？'
        ],
        personalizedQuestions: [
            {
                category: '技能深挖',
                questions: [
                    `请详细介绍你在${parsed.skills?.[0] || '核心技能'}方面的经验。`,
                    parsed.skills?.[1] ? `你如何评价自己的${parsed.skills[1]}水平？` : '你最擅长的技术栈是什么？'
                ]
            },
            {
                category: '项目经验',
                questions: [
                    '请分享一个你最有成就感的项目。',
                    '描述一次你解决复杂问题的经历。'
                ]
            },
            {
                category: '职业规划',
                questions: ['你未来3-5年的职业规划是什么？']
            }
        ],
        keyInsights: `候选人具有${parsed.yearsOfWork}年经验，擅长${parsed.skills?.slice(0, 2).join('、') || '多项技能'}。建议重点考察实际项目经验。`
    };
}

function sortResults() {
    analysisResults.sort((a, b) => {
        if (a.isVetoed && !b.isVetoed) return 1;
        if (!a.isVetoed && b.isVetoed) return -1;
        return b.scores.total - a.scores.total;
    });
}

// ===== Results View Functions =====

function renderResults() {
    renderTopCandidates();
    renderResultsTable();
}

function renderTopCandidates() {
    const container = document.getElementById('topCandidates');
    container.innerHTML = '';

    const topCandidates = analysisResults.slice(0, 5);

    topCandidates.forEach((c, i) => {
        const card = document.createElement('div');
        card.className = `candidate-card ${i === 0 ? 'rank-1' : ''}`;
        card.innerHTML = `
            <div class="candidate-rank">${i + 1}</div>
            <div class="candidate-name">${c.name}</div>
            <div class="candidate-meta">${c.parsed.school} · ${c.parsed.education}</div>
            <div class="candidate-score">
                <span class="candidate-score-value ${c.isVetoed ? 'vetoed' : ''}">${c.scores.total}</span>
                <span class="candidate-score-label">/ 100</span>
            </div>
            <div class="candidate-tags">
                <span class="tag primary">${c.parsed.yearsOfWork}年经验</span>
                <span class="tag">${c.parsed.gender}</span>
                <span class="tag">${c.parsed.age}岁</span>
            </div>
            <div class="candidate-analysis-brief">
                <div class="analysis-item highlight">
                    <span class="analysis-icon">✦</span>
                    <span>${c.analysis.highlights[0]}</span>
                </div>
                <div class="analysis-item weakness">
                    <span class="analysis-icon">△</span>
                    <span>${c.analysis.weaknesses[0]}</span>
                </div>
            </div>
            <div class="candidate-reason">${c.isVetoed ? '不满足一票否决条件' : (i === 0 ? '强烈推荐' : '建议考虑')}</div>
            <div class="candidate-actions">
                <button class="btn-primary" onclick="showDetail('${c.name}')">查看详情</button>
                <button class="btn-secondary" onclick="showDetail('${c.name}')">面试建议</button>
            </div>
        `;
        container.appendChild(card);
    });
}

function renderResultsTable() {
    const tbody = document.getElementById('resultsTableBody');
    tbody.innerHTML = '';

    analysisResults.forEach((c, i) => {
        const row = document.createElement('tr');
        const scoreClass = c.scores.total >= 80 ? 'high' : c.scores.total >= 60 ? 'medium' : 'low';

        // Build analysis snippets
        const highlightSnippet = c.analysis.highlights.slice(0, 2).join('；');
        const weaknessSnippet = c.analysis.weaknesses[0];
        const riskSnippet = c.analysis.risks[0];

        row.innerHTML = `
            <td>${i + 1}</td>
            <td><strong>${c.name}</strong></td>
            <td><span class="score-badge ${c.isVetoed ? 'vetoed' : scoreClass}">${c.scores.total}分</span></td>
            <td>${c.scores.experience}分</td>
            <td>${c.scores.skills}分</td>
            <td>${c.scores.education}分</td>
            <td>${c.scores.stability}分</td>
            <td>
                <div class="table-analysis">
                    <div class="analysis-row highlight-row" title="${c.analysis.highlights.join('；')}">
                        <span class="analysis-label hl">亮点</span>
                        <span>${highlightSnippet}</span>
                    </div>
                    <div class="analysis-row weakness-row" title="${c.analysis.weaknesses.join('；')}">
                        <span class="analysis-label wk">缺点</span>
                        <span>${weaknessSnippet}</span>
                    </div>
                    <div class="analysis-row risk-row" title="${c.analysis.risks.join('；')}">
                        <span class="analysis-label rk">风险</span>
                        <span>${riskSnippet}</span>
                    </div>
                </div>
            </td>
            <td><button class="btn-secondary" onclick="showDetail('${c.name}')">详情</button></td>
        `;
        tbody.appendChild(row);
    });
}

// ===== Real-time Adjustment =====

function toggleResultsWeights() {
    const panel = document.getElementById('resultsWeightsPanel');
    const prefsPanel = document.getElementById('resultsPrefsPanel');
    prefsPanel.style.display = 'none';
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
}

function toggleResultsPrefs() {
    const panel = document.getElementById('resultsPrefsPanel');
    const weightsPanel = document.getElementById('resultsWeightsPanel');
    weightsPanel.style.display = 'none';
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
}

function syncResultPanelValues() {
    // Sync weights
    document.getElementById('resultExpWeight').value = weights.experience;
    document.getElementById('resultExpValue').textContent = weights.experience + '%';
    document.getElementById('resultSkillWeight').value = weights.skills;
    document.getElementById('resultSkillValue').textContent = weights.skills + '%';
    document.getElementById('resultEduWeight').value = weights.education;
    document.getElementById('resultEduValue').textContent = weights.education + '%';
    document.getElementById('resultStabWeight').value = weights.stability;
    document.getElementById('resultStabValue').textContent = weights.stability + '%';
    document.getElementById('resultPrefWeight').value = weights.preference;
    document.getElementById('resultPrefValue').textContent = weights.preference + '%';
    
    document.getElementById('resultWeightTotal').textContent = '总计: 100%';

    // Sync prefs
    document.getElementById('resultAgeMin').value = preferences.ageMin || '';
    document.getElementById('resultAgeMax').value = preferences.ageMax || '';
    document.getElementById('resultEduLevel').value = preferences.education || '';
    document.getElementById('resultExpYears').value = preferences.experience || '';
    document.getElementById('resultGenderPref').value = preferences.gender || '';
}

// Auto-balancing for result panel weights - all dimensions change together
function updateResultWeight(changedType, newValue) {
    // Reuse the same algorithm as updateWeight
    updateWeight(changedType, newValue);
    
    // Update result panel displays
    const displayMap = { exp: 'Exp', skill: 'Skill', edu: 'Edu', stab: 'Stab', pref: 'Pref' };
    Object.keys(weightKeyMap).forEach(type => {
        const key = weightKeyMap[type];
        document.getElementById(`result${displayMap[type]}Weight`).value = weights[key];
        document.getElementById(`result${displayMap[type]}Value`).textContent = weights[key] + '%';
    });
    
    document.getElementById('resultWeightTotal').textContent = '总计: 100%';
}

async function applyWeightChanges() {
    await reanalyzeAll();
    document.getElementById('resultsWeightsPanel').style.display = 'none';
    syncResultPanelValues();
}

async function applyPrefChanges() {
    preferences.ageMin = document.getElementById('resultAgeMin').value;
    preferences.ageMax = document.getElementById('resultAgeMax').value;
    preferences.education = document.getElementById('resultEduLevel').value;
    preferences.experience = document.getElementById('resultExpYears').value;
    preferences.gender = document.getElementById('resultGenderPref').value;

    await reanalyzeAll();
    document.getElementById('resultsPrefsPanel').style.display = 'none';
}

async function reanalyzeAll() {
    document.getElementById('loadingOverlay').style.display = 'flex';
    document.getElementById('loadingText').textContent = '正在重新评分...';

    analysisResults = [];
    for (let i = 0; i < resumes.length; i++) {
        document.getElementById('loadingSubtext').textContent = `${i + 1} / ${resumes.length}`;
        const result = await analyzeResume(resumes[i]);
        analysisResults.push(result);
        await new Promise(r => setTimeout(r, 50));
    }

    sortResults();
    renderResults();

    document.getElementById('loadingOverlay').style.display = 'none';
    document.getElementById('loadingText').textContent = '正在解析简历...';
}

// ===== Modal Functions =====

function showDetail(name) {
    const c = analysisResults.find(x => x.name === name);
    if (!c) return;

    document.getElementById('modalTitle').textContent = c.name;

    const modalBody = document.getElementById('modalBody');
    modalBody.innerHTML = `
        <div class="detail-grid">
            <div class="detail-item">
                <label>年龄</label>
                <span>${c.parsed.age}岁${c.parsed.missingFields?.age ? ' <small class="missing-tag">未提供</small>' : ''}</span>
            </div>
            <div class="detail-item">
                <label>性别</label>
                <span>${c.parsed.gender}${c.parsed.missingFields?.gender ? ' <small class="missing-tag">未提供</small>' : ''}</span>
            </div>
            <div class="detail-item">
                <label>工作年限</label>
                <span>${c.parsed.yearsOfWork}年${c.parsed.missingFields?.yearsOfWork ? ' <small class="missing-tag">未提供</small>' : ''}</span>
            </div>
            <div class="detail-item">
                <label>学历</label>
                <span>${c.parsed.education}${c.parsed.missingFields?.education ? ' <small class="missing-tag">未提供</small>' : ''}</span>
            </div>
            <div class="detail-item">
                <label>毕业院校</label>
                <span>${c.parsed.school}${c.parsed.missingFields?.school ? ' <small class="missing-tag">未提供</small>' : ''}</span>
            </div>
            <div class="detail-item">
                <label>综合评分</label>
                <span style="color: ${c.isVetoed ? 'var(--color-danger)' : 'var(--color-accent)'}">${c.scores.total}分</span>
            </div>
        </div>

        ${c.isVetoed ? `
        <div class="detail-veto">
            <h4>⚠ 一票否决</h4>
            <p>该候选人因 ${c.vetoReason} 被系统自动否决。</p>
        </div>
        ` : ''}

        <!-- Analysis: Highlights / Weaknesses / Risks -->
        <div class="detail-section">
            <h4>综合分析</h4>
            <div class="analysis-cards">
                <div class="analysis-card highlight-card">
                    <div class="analysis-card-header">
                        <span class="analysis-card-icon">✦</span>
                        <span class="analysis-card-title">亮点</span>
                    </div>
                    <ul class="analysis-card-list">
                        ${c.analysis.highlights.map(h => `<li>${h}</li>`).join('')}
                    </ul>
                </div>
                <div class="analysis-card weakness-card">
                    <div class="analysis-card-header">
                        <span class="analysis-card-icon">△</span>
                        <span class="analysis-card-title">缺点</span>
                    </div>
                    <ul class="analysis-card-list">
                        ${c.analysis.weaknesses.map(w => `<li>${w}</li>`).join('')}
                    </ul>
                </div>
                <div class="analysis-card risk-card">
                    <div class="analysis-card-header">
                        <span class="analysis-card-icon">⚠</span>
                        <span class="analysis-card-title">风险点</span>
                    </div>
                    <ul class="analysis-card-list">
                        ${c.analysis.risks.map(r => `<li>${r}</li>`).join('')}
                    </ul>
                </div>
            </div>
        </div>

        <div class="detail-section">
            <h4>技能特长</h4>
            <div class="candidate-tags">
                ${(c.parsed.skills || []).map(s => `<span class="tag">${s}</span>`).join('')}
            </div>
        </div>

        <div class="questions-personalized">
            <h4>🎯 个性化面试问题</h4>
            <p class="questions-insight">${c.interviewQuestions.keyInsights}</p>
            ${c.interviewQuestions.personalizedQuestions.map(cat => `
                <div class="question-category">
                    <h5>${cat.category}</h5>
                    <ul class="question-list">
                        ${cat.questions.map(q => `<li>${q}</li>`).join('')}
                    </ul>
                </div>
            `).join('')}
        </div>

        <div class="questions-general">
            <div class="questions-general-header" onclick="this.parentElement.classList.toggle('expanded')">
                <h4>📋 通用问题（点击展开）</h4>
                <svg class="questions-general-toggle" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M19 9l-7 7-7-7"></path>
                </svg>
            </div>
            <div class="questions-general-content">
                <ul class="question-list">
                    ${c.interviewQuestions.generalQuestions.map(q => `<li>${q}</li>`).join('')}
                </ul>
            </div>
        </div>
    `;

    document.getElementById('detailModal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('detailModal').style.display = 'none';
}

// ===== Navigation Functions =====

function backToSetup() {
    document.getElementById('resultsView').style.display = 'none';
    document.getElementById('setupView').style.display = 'block';
}

function resetApp() {
    if (confirm('确定要重置所有数据吗？')) {
        location.reload();
    }
}

function showHelp() {
    alert('使用说明：\n\n1. 上传职位描述（JD）\n2. 批量上传候选人简历\n3. 配置评估权重和筛选偏好（可选）\n4. 配置AI模型获得更精准解析（可选）\n5. 点击「开始筛选」\n6. 在结果页面可实时调整权重和偏好，无需重新解析简历\n\n注意：一票否决仅对简历中明确包含相关信息的维度生效，信息缺失时不会触发否决。');
}

// ===== Export =====

function exportResults() {
    let csv = '\uFEFF排名,姓名,综合评分,经验,技能,学历,稳定性,一票否决,亮点,缺点,风险点,备注\n';
    analysisResults.forEach((c, i) => {
        csv += `${i + 1},${c.name},${c.scores.total},${c.scores.experience},${c.scores.skills},${c.scores.education},${c.scores.stability},${c.isVetoed ? '是' : '否'},"${c.analysis.highlights.join('；')}","${c.analysis.weaknesses.join('；')}","${c.analysis.risks.join('；')}","${c.remarks}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `简历筛选结果_${new Date().toLocaleDateString()}.csv`;
    link.click();
}

// ===== Init =====

document.getElementById('detailModal').addEventListener('click', function(e) {
    if (e.target === this) closeModal();
});

// Update AI status on load
updateAIStatus();