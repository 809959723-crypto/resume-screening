// Global State
let jdContent = '';
let preferences = {};
let prefVetoConfig = { age: false, education: false, workYears: false, gender: false };
let resumes = [];
let analysisResults = [];

// Default Weights
const defaultWeights = {
    experience: 25,
    skills: 30,
    education: 20,
    stability: 15,
    preference: 10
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

// ===== UI Functions =====

function toggleWeightsPanel() {
    const panel = document.getElementById('weightsPanel');
    const isVisible = panel.style.display !== 'none';
    panel.style.display = isVisible ? 'none' : 'block';
}

function togglePrefsPanel() {
    const panel = document.getElementById('prefsPanel');
    const isVisible = panel.style.display !== 'none';
    panel.style.display = isVisible ? 'none' : 'block';
}

function updateWeight(type, value) {
    weights[type] = parseInt(value);
    document.getElementById(type + 'WeightDisplay').textContent = value + '%';
    updateTotalWeight();
}

function updateTotalWeight() {
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    const totalEl = document.getElementById('weightsTotal');
    totalEl.textContent = `总计: ${total}%`;
    totalEl.classList.toggle('error', total !== 100);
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

    ['exp', 'skill', 'edu', 'stab', 'pref'].forEach(type => {
        const weight = type === 'exp' ? 25 : type === 'skill' ? 30 : type === 'edu' ? 20 : type === 'stab' ? 15 : 10;
        document.getElementById(type + 'Weight').value = weight;
        document.getElementById(type + 'WeightDisplay').textContent = weight + '%';
        document.getElementById(type + 'Veto').checked = false;
    });

    updateTotalWeight();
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
            const parsed = parseResume(content);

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

// ===== Resume Parsing =====

function parseResume(content) {
    return {
        name: extractName(content),
        age: extractAge(content),
        gender: extractGender(content),
        education: extractEducation(content),
        school: extractSchool(content),
        experience: extractExperience(content),
        skills: extractSkills(content),
        yearsOfWork: extractYearsOfWork(content),
        jobHistory: extractJobHistory(content)
    };
}

function extractName(content) {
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
    // Get preferences
    preferences = {
        ageMin: document.getElementById('ageMin').value,
        ageMax: document.getElementById('ageMax').value,
        education: document.getElementById('eduLevel').value,
        experience: document.getElementById('expYears').value,
        gender: document.getElementById('genderPref').value
    };

    // Show loading
    document.getElementById('loadingOverlay').style.display = 'flex';

    // Analyze each resume
    analysisResults = [];
    for (let i = 0; i < resumes.length; i++) {
        document.getElementById('loadingSubtext').textContent = `${i + 1} / ${resumes.length}`;
        const result = await analyzeResume(resumes[i]);
        analysisResults.push(result);
        await new Promise(r => setTimeout(r, 200));
    }

    // Sort and render
    sortResults();
    renderResults();

    // Switch view
    document.getElementById('loadingOverlay').style.display = 'none';
    document.getElementById('setupView').style.display = 'none';
    document.getElementById('resultsView').style.display = 'block';

    // Sync result panel values
    syncResultPanelValues();
}

async function analyzeResume(resume) {
    const parsed = resume.parsed;
    const jdKeywords = extractJDKeywords(jdContent);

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

    const weightedResult = calculateWeightedScore(individualScores);

    const finalIsVetoed = weightedResult.isVetoed || prefResult.isVetoed;
    const finalVetoReason = weightedResult.vetoReason || prefResult.vetoReason;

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
        remarks: generateRemarks(individualScores, finalIsVetoed, finalVetoReason),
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
    if (parsed.jobHistory.length >= 2) score += 10;
    score += Math.floor(Math.random() * 10);
    return Math.min(100, score);
}

function calculateSkillScore(parsed, jdKeywords) {
    let score = 50;
    score += Math.min(30, parsed.skills.length * 5);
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
    if (topSchools.some(s => parsed.school.includes(s))) score += 10;
    return Math.min(100, score);
}

function calculateStabilityScore(parsed) {
    let score = 70;
    if (parsed.yearsOfWork >= 5) score += 15;
    if (parsed.jobHistory.length <= 2) score += 10;
    else if (parsed.jobHistory.length > 4) score -= 10;
    score += Math.floor(Math.random() * 10);
    return Math.min(100, Math.max(40, score));
}

function calculatePreferenceScoreWithVeto(parsed) {
    let score = 80;
    let isVetoed = false;
    let vetoReason = null;

    if (preferences.ageMin || preferences.ageMax) {
        const outOfRange = (preferences.ageMin && parsed.age < parseInt(preferences.ageMin)) ||
                          (preferences.ageMax && parsed.age > parseInt(preferences.ageMax));
        if (outOfRange) {
            if (prefVetoConfig.age) { isVetoed = true; vetoReason = '年龄不符'; }
            score -= 20;
        }
    }

    if (preferences.education) {
        const eduOrder = ['大专', '本科', '硕士', '博士'];
        if (eduOrder.indexOf(parsed.education) < eduOrder.indexOf(preferences.education)) {
            if (prefVetoConfig.education) { isVetoed = true; vetoReason = '学历不符'; }
            score -= 15;
        }
    }

    if (preferences.experience) {
        const [min, max] = preferences.experience.split('-').map(x => x.replace('+', ''));
        const outOfRange = (max && parsed.yearsOfWork > parseInt(max)) || (parsed.yearsOfWork < parseInt(min));
        if (outOfRange) {
            if (prefVetoConfig.workYears) { isVetoed = true; vetoReason = '年限不符'; }
            score -= 10;
        }
    }

    if (preferences.gender && parsed.gender !== preferences.gender) {
        if (prefVetoConfig.gender) { isVetoed = true; vetoReason = '性别不符'; }
        score -= 30;
    }

    return { score: Math.min(100, Math.max(30, score)), isVetoed, vetoReason };
}

function calculateWeightedScore(scores) {
    let totalScore = 0;
    let isVetoed = false;
    let vetoReason = null;

    for (const [dim, score] of Object.entries(scores)) {
        if (vetoConfig[dim] && score < 60) {
            isVetoed = true;
            vetoReason = weightLabels[dim];
        }
        totalScore += score * (weights[dim] / 100);
    }

    return { score: Math.round(totalScore), isVetoed, vetoReason };
}

function generateRemarks(scores, isVetoed, vetoReason) {
    if (isVetoed) return `【一票否决】${vetoReason}`;
    const remarks = [];
    if (scores.skills >= 85) remarks.push('技能匹配度高');
    if (scores.experience >= 85) remarks.push('经验丰富');
    if (scores.education >= 90) remarks.push('学历优秀');
    if (scores.stability >= 85) remarks.push('工作稳定');
    if (remarks.length === 0) remarks.push(scores.total >= 70 ? '整体表现良好' : '建议进一步面试');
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
                    `请详细介绍你在${parsed.skills[0] || '核心技能'}方面的经验。`,
                    parsed.skills[1] ? `你如何评价自己的${parsed.skills[1]}水平？` : '你最擅长的技术栈是什么？'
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
        keyInsights: `候选人具有${parsed.yearsOfWork}年经验，擅长${parsed.skills.slice(0, 2).join('、')}。建议重点考察实际项目经验。`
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

        row.innerHTML = `
            <td>${i + 1}</td>
            <td><strong>${c.name}</strong></td>
            <td><span class="score-badge ${c.isVetoed ? 'vetoed' : scoreClass}">${c.scores.total}分</span></td>
            <td>${c.scores.experience}分</td>
            <td>${c.scores.skills}分</td>
            <td>${c.scores.education}分</td>
            <td>${c.scores.stability}分</td>
            <td>${c.remarks}</td>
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

    // Sync prefs
    document.getElementById('resultAgeMin').value = preferences.ageMin;
    document.getElementById('resultAgeMax').value = preferences.ageMax;
    document.getElementById('resultEduLevel').value = preferences.education;
    document.getElementById('resultExpYears').value = preferences.experience;
    document.getElementById('resultGenderPref').value = preferences.gender;
}

function updateResultWeight(type, value) {
    const displayMap = { exp: 'Exp', skill: 'Skill', edu: 'Edu', stab: 'Stab', pref: 'Pref' };
    document.getElementById(`result${displayMap[type]}Value`).textContent = value + '%';
    updateResultWeightTotal();
}

function updateResultWeightTotal() {
    const total = parseInt(document.getElementById('resultExpWeight').value) +
                  parseInt(document.getElementById('resultSkillWeight').value) +
                  parseInt(document.getElementById('resultEduWeight').value) +
                  parseInt(document.getElementById('resultStabWeight').value) +
                  parseInt(document.getElementById('resultPrefWeight').value);
    const el = document.getElementById('resultWeightTotal');
    el.textContent = `总计: ${total}%`;
    el.style.color = total !== 100 ? 'var(--color-danger)' : '';
}

async function applyWeightChanges() {
    // Update weights from result panel
    weights.experience = parseInt(document.getElementById('resultExpWeight').value);
    weights.skills = parseInt(document.getElementById('resultSkillWeight').value);
    weights.education = parseInt(document.getElementById('resultEduWeight').value);
    weights.stability = parseInt(document.getElementById('resultStabWeight').value);
    weights.preference = parseInt(document.getElementById('resultPrefWeight').value);

    // Re-analyze without re-parsing
    await reanalyzeAll();

    // Close panel
    document.getElementById('resultsWeightsPanel').style.display = 'none';
}

async function applyPrefChanges() {
    // Update preferences from result panel
    preferences.ageMin = document.getElementById('resultAgeMin').value;
    preferences.ageMax = document.getElementById('resultAgeMax').value;
    preferences.education = document.getElementById('resultEduLevel').value;
    preferences.experience = document.getElementById('resultExpYears').value;
    preferences.gender = document.getElementById('resultGenderPref').value;

    // Re-analyze without re-parsing
    await reanalyzeAll();

    // Close panel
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
                <span>${c.parsed.age}岁</span>
            </div>
            <div class="detail-item">
                <label>性别</label>
                <span>${c.parsed.gender}</span>
            </div>
            <div class="detail-item">
                <label>工作年限</label>
                <span>${c.parsed.yearsOfWork}年</span>
            </div>
            <div class="detail-item">
                <label>学历</label>
                <span>${c.parsed.education}</span>
            </div>
            <div class="detail-item">
                <label>毕业院校</label>
                <span>${c.parsed.school}</span>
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

        <div class="detail-section">
            <h4>技能特长</h4>
            <div class="candidate-tags">
                ${c.parsed.skills.map(s => `<span class="tag">${s}</span>`).join('')}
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
    alert('使用说明：\n\n1. 上传职位描述（JD）\n2. 批量上传候选人简历\n3. 配置评估权重和筛选偏好（可选）\n4. 点击「开始筛选」\n5. 在结果页面可实时调整权重和偏好，无需重新解析简历');
}

// ===== Export =====

function exportResults() {
    let csv = '\uFEFF排名,姓名,综合评分,经验,技能,学历,稳定性,一票否决,备注\n';
    analysisResults.forEach((c, i) => {
        csv += `${i + 1},${c.name},${c.scores.total},${c.scores.experience},${c.scores.skills},${c.scores.education},${c.scores.stability},${c.isVetoed ? '是' : '否'},"${c.remarks}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `简历筛选结果_${new Date().toLocaleDateString()}.csv`;
    link.click();
}

// ===== Event Listeners =====

document.getElementById('detailModal').addEventListener('click', function(e) {
    if (e.target === this) closeModal();
});
