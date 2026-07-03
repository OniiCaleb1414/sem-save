// ==========================================================================
// SEMESTER SAVE - APPLICATION LOGIC (VANILLA JS)
// Handles state management, UI rendering, gamified calculations, and API sync.
// ==========================================================================

// Global App State
const state = {
    data: {
        subjects: {},
        study_logs: [],
        assessments: [],
        user_stats: {
            xp: 0,
            level: 1,
            streak: 0,
            last_study_date: null
        }
    },
    activeSubject: 'COS212',
    activeView: 'dashboard',
    selectedTopicIndex: null, // For drawer interaction
    assessmentFilters: {
        module: 'all',
        type: 'all',
        status: 'all'
    },
    pomodoro: {
        minutes: 25,
        seconds: 0,
        isRunning: false,
        intervalId: null,
        mode: 'focus', // 'focus' or 'break'
        associatedSubject: 'COS212',
        associatedTopicIndex: null
    }
};

// Mascot Messages Configuration
const MascotMessages = {
    encouraging: [
        "A regular study routine is the secret to god-like code competency! Keep it up!",
        "Every Pomodoro session makes you 1% more powerful. Let's start one!",
        "No pressure, but your exams are approaching. Let's crush some topics!",
        "Remember to review the topics you've marked as 'In Progress'.",
        "A 15-minute review session is infinitely better than 0 minutes. You got this!",
        "Duo says: 'Study or else!'... Semmie says: 'You're doing great, let's keep going!' 🦉"
    ],
    cos212: [
        "Tarjan's algorithm for SCCs is tricky, but drawing the condensation graph helps! 🌳",
        "Topological sort Kahn's approach uses in-degrees. Don't forget cycle detection!  Topological sort works ONLY on DAGs.",
        "Union-Find path compression makes operations almost O(1) in practice! Absolute wizardry. 🧙‍♂️",
        "Kruskal's uses Union-Find to avoid cycles. Prim's grows a single tree. Choose wisely!"
    ],
    nmc: [
        "Remember FCC atomic packing factor is 0.74, while BCC is 0.68. Packing efficiency is key! 🔬",
        "Fick's Second Law handles non-steady state diffusion. Think of heat treatment and doping!",
        "Work hardening happens because dislocations multiply and block each other's movement. Annelaing heals this!",
        "Brittle fractures show flat surfaces; ductile fractures show cup-and-cone shapes. Watch out for DBTT!"
    ],
    ebn: [
        "Op Amps: The golden rules are v+ = v- (virtual short) and i+ = i- = 0 (infinite input impedance)! ⚡",
        "Mesh analysis uses KVL; Nodal analysis uses KCL. Inspect your nodes!",
        "Thévenin resistance Rth is found by deactivating independent sources. Voltage sources -> short, current sources -> open!",
        "Phasors convert differential equations into simple complex algebra. Cosine is your reference!"
    ]
};

// Subject Config helper for UI
const SubjectConfig = {
    COS212: {
        code: 'COS212',
        name: 'COS 212',
        icon: 'bx-git-branch',
        colorClass: 'cos',
        topicIcons: ['bx-share-alt', 'bx-transfer', 'bx-directions', 'bx-sort-alt-2', 'bx-navigation', 'bx-category', 'bx-git-merge', 'bx-pulse', 'bx-circle-quarter', 'bx-unite', 'bx-layer', 'bx-shuffle']
    },
    NMC: {
        code: 'NMC',
        name: 'NMC',
        icon: 'bx-microchip',
        colorClass: 'nmc',
        topicIcons: ['bx-cylinder', 'bx-cube', 'bx-doughnut-chart', 'bx-grid-alt', 'bx-scatter-chart', 'bx-wind', 'bx-dumbbell', 'bx-line-chart', 'bx-layer', 'bx-broken-link', 'bx-bulb', 'bx-compass']
    },
    EBN: {
        code: 'EBN',
        name: 'EBN',
        icon: 'bx-pulse',
        colorClass: 'ebn',
        topicIcons: ['bx-cog', 'bx-book-open', 'bx-chip', 'bx-math', 'bx-microchip', 'bx-circle', 'bx-timer', 'bx-time-five', 'bx-waveform', 'bx-hash']
    }
};

// API Sync Helpers
async function loadData() {
    try {
        const response = await fetch('/api/data');
        if (response.ok) {
            state.data = await response.json();
            // Verify streak calculations on load
            calculateStreak();
            return true;
        }
    } catch (e) {
        console.error('Failed to load data from server. Using localstorage backup.', e);
        const backup = localStorage.getItem('sem_save_data');
        if (backup) {
            state.data = JSON.parse(backup);
            return true;
        }
    }
    return false;
}

async function saveData() {
    // Save locally
    localStorage.setItem('sem_save_data', JSON.stringify(state.data));
    
    // Sync with server
    try {
        await fetch('/api/data', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(state.data)
        });
    } catch (e) {
        console.error('Failed to sync data with server.', e);
    }
}

// Gamified Calculations
function calculateStreak() {
    const logs = state.data.study_logs || [];
    if (logs.length === 0) {
        state.data.user_stats.streak = 0;
        return;
    }

    // Extract unique dates of sessions where study time was >= 15 minutes
    const qualifiedDates = {};
    logs.forEach(log => {
        if (log.duration >= 15) {
            const dateStr = log.date.substring(0, 10);
            qualifiedDates[dateStr] = (qualifiedDates[dateStr] || 0) + log.duration;
        }
    });

    const dates = Object.keys(qualifiedDates).sort((a, b) => new Date(b) - new Date(a));
    if (dates.length === 0) {
        state.data.user_stats.streak = 0;
        return;
    }

    const today = new Date().toISOString().substring(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().substring(0, 10);
    
    // If the most recent study day is not today or yesterday, streak is broken
    if (dates[0] !== today && dates[0] !== yesterday) {
        state.data.user_stats.streak = 0;
        return;
    }

    // Count consecutive days going backwards
    let streakCount = 1;
    let currentDate = new Date(dates[0]);

    for (let i = 1; i < dates.length; i++) {
        const nextDate = new Date(dates[i]);
        const diffTime = Math.abs(currentDate - nextDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 1) {
            streakCount++;
            currentDate = nextDate;
        } else if (diffDays > 1) {
            break; // Streak broken in the past
        }
    }

    state.data.user_stats.streak = streakCount;
}

function addXP(amount) {
    const stats = state.data.user_stats;
    const oldLevel = stats.level;
    stats.xp += amount;
    
    // 500 XP per level
    const newLevel = Math.floor(stats.xp / 500) + 1;
    stats.level = newLevel;

    if (newLevel > oldLevel) {
        triggerLevelUpCelebration(newLevel);
    }
}

// Audio synthesizer for alert sound effects
function playSound(type) {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        const now = ctx.currentTime;

        if (type === 'success') {
            // High pitch double beep
            osc.frequency.setValueAtTime(523.25, now); // C5
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
            osc.start(now);
            
            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.frequency.setValueAtTime(659.25, now + 0.15); // E5
            gain2.gain.setValueAtTime(0.1, now + 0.15);
            gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
            osc2.start(now + 0.15);
            osc2.stop(now + 0.35);
            osc.stop(now + 0.15);
        } else if (type === 'level') {
            // Arpeggio rising chord
            const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
            notes.forEach((freq, idx) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.connect(g);
                g.connect(ctx.destination);
                o.frequency.setValueAtTime(freq, now + idx * 0.1);
                g.gain.setValueAtTime(0.1, now + idx * 0.1);
                g.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.1 + 0.3);
                o.start(now + idx * 0.1);
                o.stop(now + idx * 0.1 + 0.3);
            });
        } else if (type === 'tick') {
            // Tiny tick sound
            osc.frequency.setValueAtTime(1000, now);
            gain.gain.setValueAtTime(0.02, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            osc.start(now);
            osc.stop(now + 0.05);
        }
    } catch (e) {
        console.warn('AudioContext not supported or blocked by browser policies.', e);
    }
}

// Calculate Title Name from Level
function getLevelTitle(level) {
    if (level >= 15) return "GPA God 👑";
    if (level >= 10) return "Master Semester Saver";
    if (level >= 7) return "Dean's List Legend";
    if (level >= 5) return "Exam Annihilator";
    if (level >= 3) return "Study Warrior";
    if (level >= 2) return "Semester Survivalist";
    return "Novice Saver 📖";
}

// --------------------------------------------------------------------------
// UI RENDERERS
// --------------------------------------------------------------------------

// 0. Render Flag Dropdown Switcher
function renderFlagDropdown() {
    const panel = document.getElementById('flag-dropdown-panel');
    if (!panel) return;
    panel.innerHTML = '';

    const subjects = [
        { key: 'COS212', label: 'COS 212', abbr: 'COS', colorClass: 'cos' },
        { key: 'NMC', label: 'NMC', abbr: 'NMC', colorClass: 'nmc' },
        { key: 'EBN', label: 'EBN', abbr: 'EBN', colorClass: 'ebn' }
    ];

    subjects.forEach(sub => {
        const item = document.createElement('button');
        item.className = `flag-dropdown-item ${state.activeSubject === sub.key ? 'active' : ''}`;
        item.innerHTML = `
            <span class="flag-circle ${sub.colorClass}">${sub.abbr}</span>
            <span>${sub.label}</span>
            ${state.activeSubject === sub.key ? '<i class="bx bx-check flag-tick"></i>' : ''}
        `;
        item.addEventListener('click', () => {
            state.activeSubject = sub.key;
            const root = document.documentElement;
            const config = SubjectConfig[sub.key];
            root.style.setProperty('--accent-primary', `var(--subject-${config.colorClass}-primary, var(--duo-blue))`);
            root.style.setProperty('--accent-glow', `var(--subject-${config.colorClass}-glow, rgba(28,176,246,0.3))`);
            
            // Update active flag button
            document.getElementById('active-flag-icon').textContent = sub.abbr;
            document.getElementById('active-flag-icon').className = `flag-circle ${sub.colorClass}`;
            document.getElementById('active-flag-label').textContent = sub.label;

            // Close dropdown
            panel.classList.remove('open');

            renderFlagDropdown();
            renderSubjectTabs();
            renderPath();
            playSound('tick');
        });
        panel.appendChild(item);
    });
}

// 1. Render Subject Navigation Tabs in Header
function renderSubjectTabs() {
    const container = document.getElementById('subject-tabs-container');
    container.innerHTML = '';

    Object.keys(state.data.subjects).forEach(key => {
        const sub = state.data.subjects[key];
        const config = SubjectConfig[key];
        const tab = document.createElement('button');
        tab.className = `subject-tab ${state.activeSubject === key ? 'active' : ''}`;
        tab.setAttribute('data-sub', key);

        // Count completed topics
        const done = sub.topics.filter(t => t.completed).length;
        const total = sub.topics.length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;

        tab.innerHTML = `
            <i class='bx ${config.icon}'></i>
            <span>${config.name}</span>
            <span class="tab-badge" style="font-size: 0.7rem; background: rgba(0,0,0,0.2); padding: 2px 6px; border-radius: 6px; margin-left: 4px;">${pct}%</span>
        `;

        tab.addEventListener('click', () => {
            state.activeSubject = key;
            // Update HSL theme colors in :root
            const root = document.documentElement;
            root.style.setProperty('--subject-active-primary', `var(--subject-${config.colorClass}-primary)`);
            root.style.setProperty('--subject-active-secondary', `var(--subject-${config.colorClass}-secondary)`);
            root.style.setProperty('--subject-active-glow', `var(--subject-${config.colorClass}-glow)`);
            
            renderSubjectTabs();
            renderDashboard();
            renderPath();
            updateLoggerSubjectDropdown();
            playSound('tick');
        });

        container.appendChild(tab);
    });
}

// 2. Render Header Stats (Streak, XP, Level, Crowns)
function renderHeaderStats() {
    const stats = state.data.user_stats;
    
    // Streak
    document.getElementById('header-streak').textContent = stats.streak;
    
    // Level & XP
    document.getElementById('header-level').textContent = `Lvl ${stats.level}`;
    const levelXP = stats.xp % 500;
    const pct = (levelXP / 500) * 100;
    document.getElementById('header-xp-fill').style.width = `${pct}%`;
    document.getElementById('header-xp-text').textContent = `${levelXP} / 500 XP`;

    // Crowns (Count all done topics across subjects)
    let totalCrowns = 0;
    Object.values(state.data.subjects).forEach(sub => {
        totalCrowns += sub.topics.filter(t => t.completed).length;
    });
    document.getElementById('header-crowns').textContent = totalCrowns;

    // Sidebar Info
    document.getElementById('avatar-letter').textContent = (state.data.username || 'User')[0].toUpperCase();
    document.getElementById('profile-display-name').textContent = state.data.username || 'User';
    document.getElementById('user-title-text').textContent = getLevelTitle(stats.level);
}

// 3. Render Dashboard View
function renderDashboard() {
    // 3a. Mascot Balloon advice
    const mascotBubble = document.getElementById('mascot-speech');
    const mascotGreeting = document.getElementById('mascot-greeting');
    const username = state.data.username || 'Caleb';
    mascotGreeting.textContent = `Hey there, ${username}!`;

    // Choose Mascot advice based on active subject or general
    const subKey = state.activeSubject;
    const subName = SubjectConfig[subKey].name;
    const topics = state.data.subjects[subKey]?.topics || [];
    const todo = topics.filter(t => !t.completed).length;

    let advice = "";
    if (todo > 0) {
        const randomTopic = topics.find(t => !t.completed);
        const subQuotes = MascotMessages[subKey.toLowerCase()] || [];
        const randomSubjectTip = subQuotes[Math.floor(Math.random() * subQuotes.length)] || "";
        advice = `You have ${todo} topics left to complete in ${subName}! ${randomSubjectTip} Let's crack on! 🦉`;
    } else {
        const generalQuotes = MascotMessages.encouraging;
        advice = generalQuotes[Math.floor(Math.random() * generalQuotes.length)];
    }
    mascotBubble.textContent = advice;

    // 3b. Quick stats block calculation
    const logs = state.data.study_logs || [];
    let totalMinutes = 0;
    let totalConfidenceSum = 0;
    let confidenceCount = 0;
    let totalTopics = 0;
    let completedTopics = 0;

    logs.forEach(log => totalMinutes += log.duration);
    
    Object.values(state.data.subjects).forEach(sub => {
        sub.topics.forEach(topic => {
            totalTopics++;
            if (topic.completed) completedTopics++;
            if (topic.confidence > 1 || topic.completed) {
                totalConfidenceSum += topic.confidence;
                confidenceCount++;
            }
        });
    });

    const totalHours = (totalMinutes / 60).toFixed(1);
    const avgConfidence = confidenceCount > 0 ? (totalConfidenceSum / confidenceCount).toFixed(1) : '1.0';
    const completionPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

    document.getElementById('stat-total-hours').textContent = `${totalHours}h`;
    document.getElementById('stat-avg-confidence').textContent = avgConfidence;
    document.getElementById('stat-completion-pct').textContent = `${completionPct}%`;

    // Countdown active exams
    let activeExams = 0;
    Object.values(state.data.subjects).forEach(sub => {
        const examDate = new Date(sub.exam_date);
        if (examDate >= new Date().setHours(0,0,0,0)) activeExams++;
    });
    document.getElementById('stat-remaining-exams').textContent = activeExams;

    // 3c. Subject Cards Summary Grid
    const cardsContainer = document.getElementById('dashboard-subject-cards');
    cardsContainer.innerHTML = '';

    Object.keys(state.data.subjects).forEach(key => {
        const sub = state.data.subjects[key];
        const config = SubjectConfig[key];
        
        const done = sub.topics.filter(t => t.completed).length;
        const tot = sub.topics.length;
        const pct = tot > 0 ? Math.round((done / tot) * 100) : 0;

        // Exam countdown
        const daysLeft = daysUntilExam(sub.exam_date);
        let countdownText = "";
        if (daysLeft > 0) {
            countdownText = `${daysLeft} days left`;
        } else if (daysLeft === 0) {
            countdownText = `EXAM TODAY!`;
        } else {
            countdownText = `Passed`;
        }

        const card = document.createElement('div');
        card.className = "dashboard-card sub-card glass-card";
        card.setAttribute('data-key', key);
        card.innerHTML = `
            <div class="sub-card-header">
                <span class="sub-card-name">${config.name}</span>
                <span class="sub-card-countdown" style="color: ${daysLeft <= 3 && daysLeft >= 0 ? 'var(--danger)' : 'var(--text-secondary)'}">${countdownText}</span>
            </div>
            <div class="sub-card-stats">
                <span class="sub-card-pct">${pct}%</span>
                <span class="sub-card-fraction">${done} / ${tot} Topics</span>
            </div>
            <div class="progress-bar-thin">
                <div class="progress-bar-fill-thin" style="width: ${pct}%"></div>
            </div>
            <span class="sub-card-exam-date"><i class='bx bx-calendar'></i> Exam: ${sub.exam_date}</span>
        `;

        card.addEventListener('click', () => {
            state.activeSubject = key;
            const root = document.documentElement;
            root.style.setProperty('--subject-active-primary', `var(--subject-${config.colorClass}-primary)`);
            root.style.setProperty('--subject-active-secondary', `var(--subject-${config.colorClass}-secondary)`);
            root.style.setProperty('--subject-active-glow', `var(--subject-${config.colorClass}-glow)`);
            renderSubjectTabs();
            navigateToView('path');
            playSound('tick');
        });

        cardsContainer.appendChild(card);
    });

    // 3d. Recent logs mini rendering
    const recentLogsContainer = document.getElementById('recent-logs-list');
    recentLogsContainer.innerHTML = '';
    const sortedLogs = [...logs].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);

    if (sortedLogs.length === 0) {
        recentLogsContainer.innerHTML = '<p class="empty-state-text">No study sessions logged yet.</p>';
    } else {
        sortedLogs.forEach(log => {
            const config = SubjectConfig[log.subject];
            const div = document.createElement('div');
            div.className = "mini-log-item";
            div.innerHTML = `
                <div class="log-meta-group">
                    <div class="log-subj-time">
                        <span class="log-subj-badge ${config.colorClass}">${config.name}</span>
                        <span class="log-dur"><i class='bx bx-time'></i> ${log.duration}m</span>
                    </div>
                    <span class="log-date">${log.date}</span>
                </div>
                <div class="log-xp-earned"><i class='bx bxs-zap'></i> +${log.duration * 10} XP</div>
            `;
            recentLogsContainer.appendChild(div);
        });
    }

    // 3e. Recommended topics
    const recContainer = document.getElementById('recommendations-list');
    recContainer.innerHTML = '';
    let recommendations = [];

    Object.keys(state.data.subjects).forEach(key => {
        const sub = state.data.subjects[key];
        sub.topics.forEach((topic, index) => {
            if (!topic.completed) {
                // Score based on confidence (lower is higher priority) and exam closeness
                const daysLeft = daysUntilExam(sub.exam_date);
                const daysScore = daysLeft >= 0 ? Math.max(1, 30 - daysLeft) : 1;
                const confScore = (6 - topic.confidence) * 10;
                const priority = confScore + daysScore;

                recommendations.push({
                    subjectKey: key,
                    subjectConfig: SubjectConfig[key],
                    topicIndex: index,
                    topicName: topic.name,
                    confidence: topic.confidence,
                    priority: priority
                });
            }
        });
    });

    recommendations.sort((a, b) => b.priority - a.priority);
    const topRecs = recommendations.slice(0, 3);

    if (topRecs.length === 0) {
        recContainer.innerHTML = '<p class="empty-state-text">All topics completed! You are fully prepared! 🏆</p>';
    } else {
        topRecs.forEach(rec => {
            const div = document.createElement('div');
            div.className = "recommend-item";
            div.innerHTML = `
                <div class="rec-title-group">
                    <span class="rec-subject ${rec.subjectConfig.colorClass}">${rec.subjectConfig.name}</span>
                    <span class="rec-name">${rec.topicName}</span>
                </div>
                <div class="rec-action-icon">
                    <i class='bx bx-chevron-right'></i>
                </div>
            `;
            div.addEventListener('click', () => {
                state.activeSubject = rec.subjectKey;
                const root = document.documentElement;
                root.style.setProperty('--subject-active-primary', `var(--subject-${rec.subjectConfig.colorClass}-primary)`);
                root.style.setProperty('--subject-active-secondary', `var(--subject-${rec.subjectConfig.colorClass}-secondary)`);
                root.style.setProperty('--subject-active-glow', `var(--subject-${rec.subjectConfig.colorClass}-glow)`);
                renderSubjectTabs();
                renderPath();
                navigateToView('path');
                openTopicDrawer(rec.topicIndex);
            });
            recContainer.appendChild(div);
        });
    }
}

// 4. Render Duolingo winding path view
function renderPath() {
    const subKey = state.activeSubject;
    const sub = state.data.subjects[subKey];
    if (!sub) return;

    const pathContainer = document.querySelector('.path-container');
    pathContainer.setAttribute('data-active-sub', subKey);

    document.getElementById('path-subject-title').textContent = sub.name;
    
    // Exam info countdown in sub-text
    const daysLeft = daysUntilExam(sub.exam_date);
    let countdownText = "";
    if (daysLeft > 0) {
        countdownText = `Exam date: ${sub.exam_date} (${daysLeft} days until the exam)`;
    } else if (daysLeft === 0) {
        countdownText = `Exam is TODAY! Good luck! 🚀`;
    } else {
        countdownText = `Exam date was ${sub.exam_date} (Passed)`;
    }
    document.getElementById('path-subject-subtitle').textContent = countdownText;

    const nodesWrapper = document.getElementById('path-nodes-wrapper');
    const svgLines = document.getElementById('path-svg-lines');
    
    nodesWrapper.innerHTML = '';
    
    const topics = sub.topics || [];
    const nodeCoords = [];
    
    // Define layout sizes
    const canvasWidth = document.getElementById('path-canvas-container').clientWidth || 600;
    const rowHeight = 140; // vertical distance between nodes
    const topMargin = 60;

    // Calculate coordinates for a winding snake-like trail
    topics.forEach((topic, idx) => {
        const top = topMargin + idx * rowHeight;
        
        // Horizontal offset oscillates left and right like Duolingo
        // Sequence: Center (0) -> Right (+22%) -> Center (0) -> Left (-22%) -> repeat
        const cycle = idx % 4;
        let leftPercent = 50; // Center
        
        if (cycle === 1) leftPercent = 70;      // Right
        else if (cycle === 3) leftPercent = 30; // Left
        
        const left = (leftPercent / 100) * canvasWidth;
        nodeCoords.push({ x: left, y: top, leftPercent, topPx: top });
    });

    // Adjust canvas height dynamically to fit all nodes
    const totalHeight = topMargin + topics.length * rowHeight + 80;
    document.getElementById('path-canvas-container').style.height = `${totalHeight}px`;

    // Redraw SVG path connections
    svgLines.innerHTML = '';
    
    if (topics.length > 1) {
        let pathD = '';
        nodeCoords.forEach((coord, idx) => {
            if (idx === 0) {
                pathD += `M ${coord.x} ${coord.y}`;
            } else {
                const prev = nodeCoords[idx - 1];
                // Create a smooth cubic curve between nodes
                const cpY1 = prev.y + (rowHeight * 0.4);
                const cpY2 = coord.y - (rowHeight * 0.4);
                pathD += ` C ${prev.x} ${cpY1}, ${coord.x} ${cpY2}, ${coord.x} ${coord.y}`;
            }
        });

        // Add shadow filter to SVG path for glow effect
        const filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
        filter.setAttribute('id', 'glow');
        filter.innerHTML = `<feGaussianBlur stdDeviation="3" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>`;
        svgLines.appendChild(filter);

        // Background line (grey outline)
        const pathBg = document.createElementNS("http://www.w3.org/2000/svg", "path");
        pathBg.setAttribute("d", pathD);
        pathBg.setAttribute("fill", "none");
        pathBg.setAttribute("stroke", "rgba(55, 65, 81, 0.5)");
        pathBg.setAttribute("stroke-width", "8");
        pathBg.setAttribute("stroke-linecap", "round");
        pathBg.setAttribute("stroke-dasharray", "10,12");
        svgLines.appendChild(pathBg);

        // Active path (colored line from start to highest completed node)
        // Find highest completed index
        let highestCompletedIdx = -1;
        topics.forEach((t, i) => {
            if (t.completed || t.confidence > 1) highestCompletedIdx = i;
        });

        if (highestCompletedIdx >= 0) {
            let activeD = '';
            for (let i = 0; i <= highestCompletedIdx; i++) {
                const coord = nodeCoords[i];
                if (i === 0) activeD += `M ${coord.x} ${coord.y}`;
                else {
                    const prev = nodeCoords[i - 1];
                    const cpY1 = prev.y + (rowHeight * 0.4);
                    const cpY2 = coord.y - (rowHeight * 0.4);
                    activeD += ` C ${prev.x} ${cpY1}, ${coord.x} ${cpY2}, ${coord.x} ${coord.y}`;
                }
            }

            const pathActive = document.createElementNS("http://www.w3.org/2000/svg", "path");
            pathActive.setAttribute("d", activeD);
            pathActive.setAttribute("fill", "none");
            
            // Set dynamic color based on active subject
            let activeColor = 'var(--subject-active-primary)';
            pathActive.setAttribute("stroke", activeColor);
            pathActive.setAttribute("stroke-width", "8");
            pathActive.setAttribute("stroke-linecap", "round");
            pathActive.setAttribute("filter", "url(#glow)");
            pathActive.setAttribute("style", "opacity: 0.85; transition: stroke 0.4s ease;");
            
            svgLines.appendChild(pathActive);
        }
    }

    // Render HTML nodes absolute on canvas
    topics.forEach((topic, idx) => {
        const coord = nodeCoords[idx];
        const container = document.createElement('div');
        container.className = `path-node-container`;
        container.style.left = `${coord.leftPercent}%`;
        container.style.top = `${coord.topPx}px`;

        // Determine study status class
        let statusClass = 'todo';
        let progressVal = 0;
        let iconName = SubjectConfig[subKey].topicIcons[idx % SubjectConfig[subKey].topicIcons.length];

        if (topic.completed) {
            statusClass = 'done';
            progressVal = 282.7; // 100% circle fill
            iconName = 'bx-crown'; // Crown for completed
        } else if (topic.confidence > 1) {
            statusClass = 'study';
            // Scale progress based on confidence rating
            progressVal = (topic.confidence - 1) * 70.67; // 25% increments from confidence 2-5
        }

        container.classList.add(statusClass);

        // Circle stroke offset math
        const strokeOffset = 282.7 - progressVal;

        container.innerHTML = `
            <div class="node-btn">
                <i class='bx ${iconName}'></i>
                <svg class="node-progress-svg">
                    <circle class="node-progress-circle-bg" cx="52" cy="52" r="45"></circle>
                    <circle class="node-progress-circle-fill" cx="52" cy="52" r="45" style="stroke-dashoffset: ${strokeOffset}"></circle>
                </svg>
                ${topic.completed ? '<div class="node-btn-crown"><i class="bx bxs-check-shield"></i></div>' : ''}
                ${topic.completed ? '<div class="sparkle"></div><div class="sparkle"></div><div class="sparkle"></div>' : ''}
            </div>
            <div class="node-label">
                ${idx + 1}. ${topic.name.split(':')[0]}
            </div>
        `;

        container.addEventListener('click', () => {
            openTopicDrawer(idx);
            playSound('tick');
        });

        nodesWrapper.appendChild(container);
    });
}

// 5. Open Topic Slide-Drawer Detail
function openTopicDrawer(index) {
    const subKey = state.activeSubject;
    const sub = state.data.subjects[subKey];
    const topic = sub.topics[index];
    
    state.selectedTopicIndex = index;

    // Header badge
    const badge = document.getElementById('drawer-subject-badge');
    badge.className = `drawer-subject-badge ${SubjectConfig[subKey].colorClass}`;
    badge.textContent = SubjectConfig[subKey].name;

    // Title & description
    document.getElementById('drawer-title').textContent = topic.name;
    
    // Auto-description content
    const descParts = topic.name.split(':');
    let displayDesc = topic.name;
    if (descParts.length > 1) {
        displayDesc = `<strong>Key Concepts:</strong><br>${descParts.slice(1).join(':').trim()}`;
    } else {
        displayDesc = `Study and review the details of this topic. Take notes to retain information.`;
    }
    document.getElementById('drawer-description').innerHTML = displayDesc;

    // Notes textarea
    document.getElementById('drawer-notes').value = topic.notes || '';

    // Status switcher active
    const statusBtns = document.querySelectorAll('#drawer-status-group .status-btn');
    statusBtns.forEach(btn => {
        btn.classList.remove('active');
        const btnStatus = btn.getAttribute('data-status');
        
        if (btnStatus === 'done' && topic.completed) btn.classList.add('active');
        else if (btnStatus === 'study' && !topic.completed && topic.confidence > 1) btn.classList.add('active');
        else if (btnStatus === 'todo' && !topic.completed && topic.confidence <= 1) btn.classList.add('active');
    });

    // Star rating generator
    renderInteractiveStars(topic.confidence);

    // Open Overlay
    document.getElementById('topic-drawer-overlay').classList.add('open');
}

// Render rating stars inside drawer
function renderInteractiveStars(currentRating) {
    const container = document.getElementById('drawer-rating-stars');
    container.innerHTML = '';
    
    for (let i = 1; i <= 5; i++) {
        const star = document.createElement('i');
        star.className = `bx ${i <= currentRating ? 'bxs-star filled' : 'bx-star'}`;
        star.setAttribute('data-val', i);
        
        star.addEventListener('click', () => {
            const subKey = state.activeSubject;
            const topic = state.data.subjects[subKey].topics[state.selectedTopicIndex];
            const oldConf = topic.confidence || 1;
            const newConf = i;

            if (oldConf !== newConf) {
                topic.confidence = newConf;
                
                // Earn XP for improving confidence: 50 XP per star increase!
                if (newConf > oldConf) {
                    addXP((newConf - oldConf) * 50);
                    playSound('success');
                }
                
                renderInteractiveStars(newConf);
                renderPath();
                renderHeaderStats();
                renderDashboard();
                saveData();
            }
        });

        container.appendChild(star);
    }
}

// 6. Populate Logger Subject and dynamic Topics
function updateLoggerSubjectDropdown() {
    const subjectSelect = document.getElementById('log-subject');
    subjectSelect.value = state.activeSubject;
    renderLoggerTopics();
}

function renderLoggerTopics() {
    const subjectSelect = document.getElementById('log-subject');
    const selectedSub = subjectSelect.value;
    const container = document.getElementById('log-topics-container');
    container.innerHTML = '';

    if (!selectedSub) {
        container.innerHTML = '<p class="helper-text">Select a subject first to see its topics.</p>';
        return;
    }

    const topics = state.data.subjects[selectedSub]?.topics || [];
    
    if (topics.length === 0) {
        container.innerHTML = '<p class="helper-text">No topics found for this subject.</p>';
        return;
    }

    topics.forEach((topic, idx) => {
        const label = document.createElement('label');
        label.className = "checkbox-label";
        
        const shortName = topic.name.split(':')[0];
        
        label.innerHTML = `
            <input type="checkbox" name="log-topic-item" value="${topic.name}">
            <span>${idx + 1}. ${shortName}</span>
        `;
        container.appendChild(label);
    });
}

// 7. Render Analytics & History Log
function renderAnalytics() {
    const logs = state.data.study_logs || [];
    
    // 7a. Calculation for Hours Chart
    const hoursPerSub = { COS212: 0, NMC: 0, EBN: 0 };
    logs.forEach(log => {
        if (hoursPerSub[log.subject] !== undefined) {
            hoursPerSub[log.subject] += log.duration;
        }
    });

    const hoursBarContainer = document.getElementById('hours-bar-chart');
    hoursBarContainer.innerHTML = '';

    // Find max value to calibrate percentages
    const maxMins = Math.max(...Object.values(hoursPerSub), 60); // At least 1 hour threshold

    Object.keys(hoursPerSub).forEach(key => {
        const config = SubjectConfig[key];
        const mins = hoursPerSub[key];
        const hrs = (mins / 60).toFixed(1);
        const percent = (mins / maxMins) * 100;

        const row = document.createElement('div');
        row.className = "chart-bar-row";
        row.setAttribute('data-sub', key);
        row.innerHTML = `
            <span class="chart-bar-lbl">${config.name}</span>
            <div class="chart-bar-outer">
                <div class="chart-bar-inner" style="width: ${percent}%"></div>
            </div>
            <span class="chart-bar-val">${hrs}h</span>
        `;
        hoursBarContainer.appendChild(row);
    });

    // 7b. Calculation for Confidence trends
    const confContainer = document.getElementById('confidence-chart');
    confContainer.innerHTML = '';

    Object.keys(state.data.subjects).forEach(key => {
        const sub = state.data.subjects[key];
        const config = SubjectConfig[key];
        
        // Average confidence score
        let sum = 0;
        let count = 0;
        sub.topics.forEach(t => {
            sum += t.confidence;
            count++;
        });

        const avg = count > 0 ? Math.round(sum / count) : 1;

        // Generate stars element
        let starsHTML = '';
        for (let i = 1; i <= 5; i++) {
            if (i <= avg) {
                starsHTML += `<i class='bx bxs-star'></i>`;
            } else {
                starsHTML += `<i class='bx bx-star empty-star'></i>`;
            }
        }

        const row = document.createElement('div');
        row.className = "chart-line-row";
        row.innerHTML = `
            <span class="chart-line-lbl">${config.name}</span>
            <div class="chart-line-stars">${starsHTML}</div>
        `;
        confContainer.appendChild(row);
    });

    // 7c. Level milestones tracker
    const milestones = [
        { level: 1, title: "Novice Saver", desc: "First step on the journey" },
        { level: 2, title: "Semester Survivalist", desc: "Unlock path winding maps" },
        { level: 3, title: "Study Warrior", desc: "Gain intermediate subject advice" },
        { level: 5, title: "Exam Annihilator", desc: "Master fundamental circuits & materials" },
        { level: 7, title: "Dean's List Legend", desc: "Complete all first-order circuits" },
        { level: 10, title: "Master Semester Saver", desc: "Achieve complete structural optimization" }
    ];

    const currentLevel = state.data.user_stats.level;
    const milestoneContainer = document.getElementById('milestones-container');
    milestoneContainer.innerHTML = '';

    milestones.forEach(m => {
        const isUnlocked = currentLevel >= m.level;
        const div = document.createElement('div');
        div.className = `milestone-item ${isUnlocked ? 'unlocked' : ''}`;
        div.innerHTML = `
            <div class="milestone-info">
                <span class="milestone-title" style="color: ${isUnlocked ? 'var(--text-primary)' : 'var(--text-muted)'}">${m.title} (Level ${m.level})</span>
                <span class="milestone-desc">${m.desc}</span>
            </div>
            <div class="milestone-status ${isUnlocked ? 'unlocked' : 'locked'}">
                <i class='bx ${isUnlocked ? 'bxs-lock-open' : 'bxs-lock'}'></i>
            </div>
        `;
        milestoneContainer.appendChild(div);
    });

    // 7d. Render Complete Study History
    const historyContainer = document.getElementById('complete-history-list');
    historyContainer.innerHTML = '';

    if (logs.length === 0) {
        historyContainer.innerHTML = '<p class="empty-state-text">No study sessions logged yet.</p>';
    } else {
        const sorted = [...logs].sort((a, b) => new Date(b.date) - new Date(a.date));
        sorted.forEach(log => {
            const config = SubjectConfig[log.subject];
            const card = document.createElement('div');
            card.className = "history-card";
            card.innerHTML = `
                <div class="history-card-header">
                    <div class="history-card-subj-row">
                        <span class="log-subj-badge ${config.colorClass}">${config.name}</span>
                        <span class="log-dur"><i class='bx bx-time'></i> ${log.duration} mins</span>
                    </div>
                    <button class="history-card-delete-btn" data-id="${log.id}" title="Delete session"><i class='bx bx-x'></i></button>
                </div>
                <div class="history-card-body">
                    <span class="log-date">${log.date}</span>
                    <span class="history-card-topics"><strong>Topics:</strong> ${log.topics.join(', ')}</span>
                    ${log.notes ? `<div class="history-card-notes">${log.notes}</div>` : ''}
                </div>
            `;

            // Delete click listener
            card.querySelector('.history-card-delete-btn').addEventListener('click', (e) => {
                const logId = e.currentTarget.getAttribute('data-id');
                deleteStudyLog(logId);
            });

            historyContainer.appendChild(card);
        });
    }
}

// Delete study log
function deleteStudyLog(id) {
    const logIndex = state.data.study_logs.findIndex(log => log.id === id);
    if (logIndex >= 0) {
        const log = state.data.study_logs[logIndex];
        
        // Deduct XP: 10 XP per minute studied
        const xpDeduction = log.duration * 10;
        state.data.user_stats.xp = Math.max(0, state.data.user_stats.xp - xpDeduction);
        state.data.user_stats.level = Math.floor(state.data.user_stats.xp / 500) + 1;

        // Remove from list
        state.data.study_logs.splice(logIndex, 1);
        
        calculateStreak();
        renderHeaderStats();
        renderDashboard();
        renderAnalytics();
        saveData();
        playSound('tick');
    }
}

// 8. Render Assessments Dashboard
function renderAssessments() {
    const assessments = state.data.assessments || [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Auto-update statuses
    assessments.forEach(a => {
        const aDate = new Date(a.date);
        if (a.grade && a.grade.received !== null) {
            a.status = 'Completed';
        } else if (aDate < today) {
            a.status = 'Overdue';
        } else {
            a.status = 'Upcoming';
        }
    });

    // --- Course Summary Grade Cards ---
    const courseCardsContainer = document.getElementById('assessments-course-cards');
    if (courseCardsContainer) {
        courseCardsContainer.innerHTML = '';
        Object.keys(SubjectConfig).forEach(key => {
            const config = SubjectConfig[key];
            const subAssessments = assessments.filter(a => a.module === key);
            
            // Calculate weighted average grade
            let totalWeight = 0;
            let weightedScore = 0;
            subAssessments.forEach(a => {
                if (a.grade && a.grade.received !== null && a.grade.max > 0) {
                    const pct = (a.grade.received / a.grade.max) * 100;
                    weightedScore += pct * a.weight;
                    totalWeight += a.weight;
                }
            });
            const avgGrade = totalWeight > 0 ? (weightedScore / totalWeight).toFixed(1) : '--';
            const upcoming = subAssessments.filter(a => a.status === 'Upcoming').length;
            const gradeColor = avgGrade === '--' ? 'var(--text-muted)' : parseFloat(avgGrade) >= 75 ? 'var(--duo-green)' : parseFloat(avgGrade) >= 50 ? 'var(--duo-orange)' : 'var(--duo-pink)';

            const card = document.createElement('div');
            card.className = 'course-summary-card duo-card';
            card.innerHTML = `
                <div class="course-card-header">
                    <span class="course-badge ${config.colorClass}">${config.name}</span>
                    <span class="course-upcoming-count">${upcoming} upcoming</span>
                </div>
                <div class="course-avg-grade" style="color: ${gradeColor};">${avgGrade}%</div>
                <div class="course-card-lbl">Weighted Avg</div>
            `;
            card.addEventListener('click', () => {
                state.assessmentFilters.module = key;
                document.querySelectorAll('#filter-module-pills .filter-pill').forEach(p => {
                    p.classList.toggle('active', p.getAttribute('data-filter') === key);
                });
                renderAssessments();
            });
            courseCardsContainer.appendChild(card);
        });
    }

    // --- Filter Table ---
    const { module, type, status } = state.assessmentFilters;
    let filtered = [...assessments];

    if (module !== 'all') filtered = filtered.filter(a => a.module === module);
    if (type !== 'all') filtered = filtered.filter(a => a.type === type);
    if (status !== 'all') filtered = filtered.filter(a => a.status === status);

    // Sort by date ascending (upcoming first)
    filtered.sort((a, b) => new Date(a.date) - new Date(b.date));

    const tbody = document.getElementById('assessments-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color: var(--text-muted); padding: 40px;">No assessments found. Add one using the button above!</td></tr>`;
        return;
    }

    filtered.forEach(a => {
        const config = SubjectConfig[a.module] || { name: a.module, colorClass: '' };
        const daysLeft = Math.ceil((new Date(a.date) - today) / (1000 * 60 * 60 * 24));
        let daysText = '';
        if (a.status === 'Completed') daysText = '<span style="color:var(--duo-green)">✓ Done</span>';
        else if (daysLeft === 0) daysText = '<span style="color:var(--duo-orange)">Today!</span>';
        else if (daysLeft < 0) daysText = '<span style="color:var(--duo-pink)">Overdue</span>';
        else daysText = `<span style="color:var(--text-secondary)">in ${daysLeft}d</span>`;

        let gradeHtml = '--';
        if (a.grade && a.grade.max > 0) {
            const pct = ((a.grade.received / a.grade.max) * 100).toFixed(1);
            const gradeColor = parseFloat(pct) >= 75 ? 'var(--duo-green)' : parseFloat(pct) >= 50 ? 'var(--duo-orange)' : 'var(--duo-pink)';
            gradeHtml = `<span style="color:${gradeColor}; font-weight:700;">${a.grade.received}/${a.grade.max} (${pct}%)</span>`;
        }

        let statusBadge = '';
        if (a.status === 'Completed') statusBadge = `<span class="status-pill status-done">Completed</span>`;
        else if (a.status === 'Overdue') statusBadge = `<span class="status-pill status-overdue">Overdue</span>`;
        else statusBadge = `<span class="status-pill status-upcoming">Upcoming</span>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><span class="log-subj-badge ${config.colorClass}">${config.name}</span></td>
            <td><span class="type-tag type-${a.type.replace(' ', '-').toLowerCase()}">${a.type}</span></td>
            <td class="assess-name-cell">${a.name}</td>
            <td>${a.date} ${daysText}</td>
            <td>${a.weight}%</td>
            <td>${gradeHtml}</td>
            <td>${statusBadge}</td>
            <td>
                <button class="btn-icon-action btn-delete-assess" data-id="${a.id}" title="Delete">
                    <i class='bx bx-trash'></i>
                </button>
            </td>
        `;

        tr.querySelector('.btn-delete-assess').addEventListener('click', (e) => {
            const id = e.currentTarget.getAttribute('data-id');
            state.data.assessments = state.data.assessments.filter(x => x.id !== id);
            saveData();
            renderAssessments();
            playSound('tick');
        });

        tbody.appendChild(tr);
    });
}

// 9. Settings Views Form populate
function loadSettings() {
    document.getElementById('settings-username').value = state.data.username || 'Caleb';
    
    // Exam dates mapping
    document.getElementById('exam-cos212').value = state.data.subjects.COS212?.exam_date || '2026-06-08';
    document.getElementById('exam-nmc').value = state.data.subjects.NMC?.exam_date || '2026-06-09';
    document.getElementById('exam-ebn').value = state.data.subjects.EBN?.exam_date || '2026-06-10';
}

// --------------------------------------------------------------------------
// POMODORO TIMER CORE
// --------------------------------------------------------------------------
function initPomodoro() {
    const playBtn = document.getElementById('sidebar-pomo-play');
    const resetBtn = document.getElementById('sidebar-pomo-reset');
    
    playBtn.addEventListener('click', togglePomodoro);
    resetBtn.addEventListener('click', resetPomodoro);
}

function togglePomodoro() {
    const playBtn = document.getElementById('sidebar-pomo-play');
    if (state.pomodoro.isRunning) {
        // Pause
        clearInterval(state.pomodoro.intervalId);
        state.pomodoro.isRunning = false;
        playBtn.innerHTML = "<i class='bx bx-play'></i>";
    } else {
        // Start/Resume
        state.pomodoro.isRunning = true;
        playBtn.innerHTML = "<i class='bx bx-pause'></i>";
        state.pomodoro.intervalId = setInterval(tickPomodoro, 1000);
    }
    playSound('tick');
}

function tickPomodoro() {
    const pomo = state.pomodoro;
    if (pomo.seconds === 0) {
        if (pomo.minutes === 0) {
            // Timer complete!
            handlePomodoroCompletion();
            return;
        } else {
            pomo.minutes--;
            pomo.seconds = 59;
        }
    } else {
        pomo.seconds--;
    }
    updatePomodoroDisplay();
}

function resetPomodoro() {
    const pomo = state.pomodoro;
    clearInterval(pomo.intervalId);
    pomo.isRunning = false;
    pomo.mode = 'focus';
    pomo.minutes = 25;
    pomo.seconds = 0;
    
    document.getElementById('sidebar-pomo-play').innerHTML = "<i class='bx bx-play'></i>";
    document.getElementById('sidebar-pomo-mode').textContent = 'Focus';
    document.getElementById('sidebar-pomo-mode').style.backgroundColor = 'var(--accent-primary)';
    
    updatePomodoroDisplay();
    playSound('tick');
}

function updatePomodoroDisplay() {
    const pomo = state.pomodoro;
    const minsStr = pomo.minutes.toString().padStart(2, '0');
    const secsStr = pomo.seconds.toString().padStart(2, '0');
    document.getElementById('sidebar-pomo-time').textContent = `${minsStr}:${secsStr}`;
}

function handlePomodoroCompletion() {
    const pomo = state.pomodoro;
    clearInterval(pomo.intervalId);
    pomo.isRunning = false;
    document.getElementById('sidebar-pomo-play').innerHTML = "<i class='bx bx-play'></i>";

    // Play Alert Sound
    playSound('success');

    if (pomo.mode === 'focus') {
        // Claim XP: +250 XP for a focus session!
        addXP(250);
        renderHeaderStats();
        
        // Auto-switch view to Study Logger & prefill
        navigateToView('logger');
        
        // Autofill Logger form
        const subjectSelect = document.getElementById('log-subject');
        subjectSelect.value = pomo.associatedSubject || state.activeSubject;
        renderLoggerTopics();
        
        document.getElementById('log-duration').value = 25; // 25m Pomodoro
        document.getElementById('log-notes').value = "Completed 25-minute Pomodoro study block. Focus session finished successfully!";
        
        // Trigger alert bubble mascot advice
        const mascotBubble = document.getElementById('mascot-speech');
        mascotBubble.textContent = "Awesome Pomodoro block! You earned +250 XP. Save your study log to claim even more XP! 🦉";

        // Flip Pomodoro to Break Mode
        pomo.mode = 'break';
        pomo.minutes = 5;
        pomo.seconds = 0;
        document.getElementById('sidebar-pomo-mode').textContent = 'Break';
        document.getElementById('sidebar-pomo-mode').style.backgroundColor = 'var(--success)';
    } else {
        // Break session finished
        pomo.mode = 'focus';
        pomo.minutes = 25;
        pomo.seconds = 0;
        document.getElementById('sidebar-pomo-mode').textContent = 'Focus';
        document.getElementById('sidebar-pomo-mode').style.backgroundColor = 'var(--accent-primary)';
        
        const mascotBubble = document.getElementById('mascot-speech');
        mascotBubble.textContent = "Break finished! Ready to lock back in? Let's start another focus block! 🦉";
    }

    updatePomodoroDisplay();
    saveData();
}

// --------------------------------------------------------------------------
// MODAL CELEBRATIONS
// --------------------------------------------------------------------------
function triggerLevelUpCelebration(newLevel) {
    playSound('level');
    
    // Set level values
    document.getElementById('levelup-number').textContent = newLevel;
    document.getElementById('levelup-title-unlocked').textContent = getLevelTitle(newLevel);
    
    // Add confetti particles
    const confettiContainer = document.getElementById('levelup-confetti');
    confettiContainer.innerHTML = '';
    
    const colors = ['#facc15', '#f97316', '#10b981', '#00d2ff', '#b92b27', '#e94057'];
    for (let i = 0; i < 40; i++) {
        const piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.left = `${Math.random() * 100}%`;
        piece.style.background = colors[Math.floor(Math.random() * colors.length)];
        piece.style.animationDelay = `${Math.random() * 2}s`;
        piece.style.transform = `rotate(${Math.random() * 360}deg)`;
        confettiContainer.appendChild(piece);
    }

    // Open celebration modal
    document.getElementById('levelup-modal-overlay').classList.add('open');
}

// --------------------------------------------------------------------------
// UTILITIES
// --------------------------------------------------------------------------
function navigateToView(viewName) {
    state.activeView = viewName;
    
    // Sidebar active item class toggle
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-view') === viewName) {
            item.classList.add('active');
        }
    });

    // Header title update
    const viewTitles = {
        'path': 'Learn Path',
        'dashboard': 'Stats & Quests',
        'assessments': 'Assessments',
        'logger': 'Log Session',
        'analytics': 'Analytics',
        'weekly': 'Weekly Review',
        'monetize': 'Monetization',
        'settings': 'Settings'
    };
    const titleEl = document.getElementById('header-view-title');
    if (titleEl) titleEl.textContent = viewTitles[viewName] || viewName;

    // Content view section toggle
    const views = document.querySelectorAll('.view-section');
    views.forEach(section => {
        section.classList.remove('active');
        if (section.id === `view-${viewName}`) {
            section.classList.add('active');
        }
    });

    // Sub-renders
    if (viewName === 'dashboard') renderDashboard();
    else if (viewName === 'path') renderPath();
    else if (viewName === 'logger') {
        updateLoggerSubjectDropdown();
    }
    else if (viewName === 'analytics') renderAnalytics();
    else if (viewName === 'assessments') renderAssessments();
    else if (viewName === 'settings') loadSettings();
}

function daysUntilExam(dateStr) {
    if (!dateStr) return -1;
    const exam = new Date(dateStr);
    const today = new Date();
    today.setHours(0,0,0,0);
    const diff = exam - today;
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

// --------------------------------------------------------------------------
// EVENT LISTENERS INITIALIZATION
// --------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
    // 1. Load Data
    const success = await loadData();
    if (!success) {
        console.warn('Initializing default blank structure.');
    }

    // Ensure assessments array exists
    if (!state.data.assessments) state.data.assessments = [];

    // 2. Render initial tabs & components
    renderSubjectTabs();
    renderFlagDropdown();
    renderHeaderStats();
    navigateToView('dashboard');
    initPomodoro();

    // Flag Dropdown Toggle
    const flagBtn = document.getElementById('active-flag-btn');
    const flagPanel = document.getElementById('flag-dropdown-panel');
    if (flagBtn && flagPanel) {
        flagBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            flagPanel.classList.toggle('open');
        });
        document.addEventListener('click', () => {
            flagPanel.classList.remove('open');
        });
    }

    // 3. Navigation clicks
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetView = item.getAttribute('data-view');
            navigateToView(targetView);
            playSound('tick');
        });
    });

    // Assessment filter pills
    document.querySelectorAll('#filter-module-pills .filter-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('#filter-module-pills .filter-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            state.assessmentFilters.module = pill.getAttribute('data-filter');
            renderAssessments();
        });
    });
    document.querySelectorAll('#filter-type-pills .filter-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('#filter-type-pills .filter-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            state.assessmentFilters.type = pill.getAttribute('data-filter');
            renderAssessments();
        });
    });
    document.querySelectorAll('#filter-status-pills .filter-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('#filter-status-pills .filter-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            state.assessmentFilters.status = pill.getAttribute('data-filter');
            renderAssessments();
        });
    });

    // Open add assessment modal
    const btnOpenAssessment = document.getElementById('btn-open-add-assessment');
    if (btnOpenAssessment) {
        btnOpenAssessment.addEventListener('click', () => {
            document.getElementById('add-assessment-overlay').classList.add('open');
        });
    }
    const btnCloseAssessmentModal = document.getElementById('btn-close-assessment-modal');
    if (btnCloseAssessmentModal) {
        btnCloseAssessmentModal.addEventListener('click', () => {
            document.getElementById('add-assessment-overlay').classList.remove('open');
        });
    }
    const addAssessmentForm = document.getElementById('add-assessment-form');
    if (addAssessmentForm) {
        addAssessmentForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const sub = document.getElementById('add-assess-sub').value;
            const type = document.getElementById('add-assess-type').value;
            const name = document.getElementById('add-assess-name').value;
            const date = document.getElementById('add-assess-date').value;
            const weight = parseFloat(document.getElementById('add-assess-weight').value) || 0;
            const received = document.getElementById('add-assess-received').value;
            const max = document.getElementById('add-assess-max').value;

            const newAssessment = {
                id: 'assess-' + Date.now(),
                module: sub,
                type,
                name,
                date,
                weight,
                grade: received && max ? { received: parseFloat(received), max: parseFloat(max) } : null,
                status: new Date(date) < new Date() && received ? 'Completed' : 'Upcoming'
            };

            if (!state.data.assessments) state.data.assessments = [];
            state.data.assessments.push(newAssessment);
            addXP(100);
            renderAssessments();
            renderHeaderStats();
            saveData();
            addAssessmentForm.reset();
            document.getElementById('add-assessment-overlay').classList.remove('open');
            playSound('success');
        });
    }

    // 4. Logger Form Submit
    const logForm = document.getElementById('study-log-form');
    if (logForm) {
    logForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const subject = document.getElementById('log-subject').value;
        const date = document.getElementById('log-date').value;
        const duration = parseInt(document.getElementById('log-duration').value);
        
        // Find checked topics
        const checkedBoxes = document.querySelectorAll('input[name="log-topic-item"]:checked');
        const coveredTopics = Array.from(checkedBoxes).map(box => box.value);
        
        const notes = document.getElementById('log-notes').value;
        
        // Get confidence selection
        const checkedConfStar = document.querySelector('input[name="log-conf-star"]:checked');
        const confidence = checkedConfStar ? parseInt(checkedConfStar.value) : 1;

        if (coveredTopics.length === 0) {
            alert('Please select at least one topic covered during the study session!');
            return;
        }

        // Construct log payload
        const logId = 'log-' + Date.now();
        const newLog = {
            id: logId,
            subject,
            date,
            duration,
            topics: coveredTopics,
            confidence,
            notes
        };

        state.data.study_logs.push(newLog);

        // Update topics completeness/confidence in state
        const sub = state.data.subjects[subject];
        coveredTopics.forEach(topicName => {
            const topic = sub.topics.find(t => t.name === topicName);
            if (topic) {
                topic.completed = true;
                topic.completed_date = new Date().toISOString();
                topic.last_reviewed = new Date().toISOString();
                topic.confidence = Math.max(topic.confidence, confidence);
            }
        });

        // Claim XP: +10 XP per minute studied, plus +100 bonus for logging!
        const xpEarned = (duration * 10) + 100;
        addXP(xpEarned);

        // Recalculate streaks & stats
        calculateStreak();
        renderHeaderStats();
        
        // Reset form & update UI
        logForm.reset();
        document.getElementById('log-date').value = new Date().toISOString().substring(0, 10);
        renderLoggerTopics();
        
        saveData();
        playSound('success');

        // Go back to Dashboard/Learn
        navigateToView('dashboard');
        
        // Display toast alert mascot bubble
        const mascotBubble = document.getElementById('mascot-speech');
        if (mascotBubble) mascotBubble.textContent = `Excellent job! You studied for ${duration} minutes, covered ${coveredTopics.length} topics and earned +${xpEarned} XP! Keep grinding! 🦉`;
    });
    }

    // Form Subject Dropdown Change
    const logSubjectEl = document.getElementById('log-subject');
    if (logSubjectEl) logSubjectEl.addEventListener('change', renderLoggerTopics);

    // 5. Drawer Actions
    document.getElementById('btn-close-drawer').addEventListener('click', () => {
        document.getElementById('topic-drawer-overlay').classList.remove('open');
    });

    // Close on overlay click
    document.getElementById('topic-drawer-overlay').addEventListener('click', (e) => {
        if (e.target.id === 'topic-drawer-overlay') {
            document.getElementById('topic-drawer-overlay').classList.remove('open');
        }
    });

    // Auto-save notes on blur/change inside drawer
    document.getElementById('drawer-notes').addEventListener('blur', () => {
        const subKey = state.activeSubject;
        const topicIdx = state.selectedTopicIndex;
        if (topicIdx === null) return;
        
        const noteText = document.getElementById('drawer-notes').value;
        state.data.subjects[subKey].topics[topicIdx].notes = noteText;
        
        saveData();
    });

    // Drawer status change button clicks
    const statusBtns = document.querySelectorAll('#drawer-status-group .status-btn');
    statusBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const subKey = state.activeSubject;
            const topicIdx = state.selectedTopicIndex;
            if (topicIdx === null) return;

            const targetStatus = e.currentTarget.getAttribute('data-status');
            const topic = state.data.subjects[subKey].topics[topicIdx];

            // Reset drawer buttons
            statusBtns.forEach(b => b.classList.remove('active'));
            e.currentTarget.classList.add('active');

            const nowStr = new Date().toISOString();

            if (targetStatus === 'done') {
                if (!topic.completed) {
                    topic.completed = true;
                    topic.completed_date = nowStr;
                    topic.last_reviewed = nowStr;
                    // Auto raise confidence to at least 3 if marking complete
                    topic.confidence = Math.max(topic.confidence, 3);
                    addXP(100); // 100 XP for topic completion
                }
            } else if (targetStatus === 'study') {
                topic.completed = false;
                topic.completed_date = null;
                topic.last_reviewed = nowStr;
                // In-progress defaults to confidence 2
                topic.confidence = Math.max(topic.confidence, 2);
            } else {
                // Todo
                topic.completed = false;
                topic.completed_date = null;
                topic.confidence = 1;
            }

            renderInteractiveStars(topic.confidence);
            renderPath();
            renderHeaderStats();
            renderDashboard();
            saveData();
            playSound('success');
        });
    });

    // Drawer Save Notes and Close button
    document.getElementById('drawer-save-close').addEventListener('click', () => {
        const subKey = state.activeSubject;
        const topicIdx = state.selectedTopicIndex;
        if (topicIdx !== null) {
            const noteText = document.getElementById('drawer-notes').value;
            state.data.subjects[subKey].topics[topicIdx].notes = noteText;
            saveData();
        }
        document.getElementById('topic-drawer-overlay').classList.remove('open');
        playSound('tick');
    });

    // Drawer Start Focus Timer
    document.getElementById('drawer-start-pomo').addEventListener('click', () => {
        const subKey = state.activeSubject;
        const topicIdx = state.selectedTopicIndex;

        // Reset timer as focus
        state.pomodoro.associatedSubject = subKey;
        state.pomodoro.associatedTopicIndex = topicIdx;
        
        resetPomodoro();
        togglePomodoro(); // Start ticking automatically
        
        // Close drawer
        document.getElementById('topic-drawer-overlay').classList.remove('open');
        
        // Scroll sidebar into view or highlight Pomodoro
        const pomoBox = document.querySelector('.sidebar-pomo');
        pomoBox.style.boxShadow = '0 0 15px var(--accent-primary-glow)';
        setTimeout(() => { pomoBox.style.boxShadow = 'none'; }, 2000);
    });

    // 6. Profile Settings Form Submit
    const profileForm = document.getElementById('settings-profile-form');
    profileForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('settings-username').value;
        state.data.username = username;
        
        renderHeaderStats();
        renderDashboard();
        saveData();
        playSound('success');
        alert('Profile saved successfully!');
    });

    // Exams Schedule Form Submit
    const examsForm = document.getElementById('settings-exams-form');
    examsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        state.data.subjects.COS212.exam_date = document.getElementById('exam-cos212').value;
        state.data.subjects.NMC.exam_date = document.getElementById('exam-nmc').value;
        state.data.subjects.EBN.exam_date = document.getElementById('exam-ebn').value;

        renderDashboard();
        renderPath();
        saveData();
        playSound('success');
        alert('Exam schedule updated successfully!');
    });

    // Reset All App Data Button
    document.getElementById('btn-reset-app-data').addEventListener('click', () => {
        if (confirm('Are you absolutely sure you want to reset all app progress data? This will wipe your history, streaks, and confidence scores!')) {
            localStorage.removeItem('sem_save_data');
            // Force re-initialization on server by sending empty payload
            fetch('/api/data', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reset: true }) // Server will catch invalid format or reset
            }).then(() => {
                location.reload();
            });
        }
    });

    // 7. Level Up Close celebration
    document.getElementById('btn-close-levelup').addEventListener('click', () => {
        document.getElementById('levelup-modal-overlay').classList.remove('open');
        addXP(100); // Claim 100 XP streak bonus!
        renderHeaderStats();
        saveData();
    });

    // 8. Toggle view → Analytics
    const btnViewToggle = document.getElementById('btn-view-toggle-list');
    if (btnViewToggle) {
        btnViewToggle.addEventListener('click', () => {
            navigateToView('analytics');
        });
    }

    document.getElementById('btn-view-all-logs').addEventListener('click', () => {
        navigateToView('analytics');
    });

    // Default pre-fill current date in form
    const logDateEl = document.getElementById('log-date');
    if (logDateEl) logDateEl.value = new Date().toISOString().substring(0, 10);

    const reviewDateEl = document.getElementById('review-date');
    if (reviewDateEl) reviewDateEl.value = new Date().toISOString().substring(0, 10);
});
