/**
 * PomodoroPro - Main JavaScript
 * Timer functionality with stats, history, and sound notifications
 */

class PomodoroPro {
    constructor() {
        // Timer settings (in seconds)
        this.modes = {
            work: { time: 25 * 60, label: 'Focus Time' },
            shortBreak: { time: 5 * 60, label: 'Short Break' },
            longBreak: { time: 15 * 60, label: 'Long Break' }
        };
        
        // State
        this.currentMode = 'work';
        this.timeLeft = this.modes.work.time;
        this.isRunning = false;
        this.interval = null;
        this.currentTask = '';
        
        // Stats
        this.stats = this.loadStats();
        
        // DOM Elements
        this.elements = {
            time: document.querySelector('.time'),
            modeLabel: document.querySelector('.mode-label'),
            progressRing: document.querySelector('.progress-ring-fill'),
            toggleBtn: document.getElementById('toggleBtn'),
            resetBtn: document.getElementById('resetBtn'),
            skipBtn: document.getElementById('skipBtn'),
            playIcon: document.querySelector('.play-icon'),
            pauseIcon: document.querySelector('.pause-icon'),
            taskInput: document.getElementById('taskInput'),
            currentTask: document.getElementById('currentTask'),
            todayCount: document.getElementById('todayCount'),
            totalCount: document.getElementById('totalCount'),
            streakCount: document.getElementById('streakCount'),
            modeBtns: document.querySelectorAll('.mode-btn'),
            historyTabs: document.querySelectorAll('.history-tab'),
            historyChart: document.getElementById('historyChart')
        };
        
        // Progress ring circumference (2 * PI * 54)
        this.circumference = 339.292;
        
        // Audio context for sound notifications
        this.audioContext = null;
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.updateDisplay();
        this.updateProgress();
        this.updateStats();
        this.renderHistory('daily');
        this.checkNewDay();
    }
    
    setupEventListeners() {
        // Mode buttons
        this.elements.modeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.dataset.mode;
                this.switchMode(mode);
            });
        });
        
        // Control buttons
        this.elements.toggleBtn.addEventListener('click', () => this.toggleTimer());
        this.elements.resetBtn.addEventListener('click', () => this.resetTimer());
        this.elements.skipBtn.addEventListener('click', () => this.skipTimer());
        
        // Task input
        this.elements.taskInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.setTask(this.elements.taskInput.value.trim());
            }
        });
        
        this.elements.taskInput.addEventListener('blur', () => {
            this.setTask(this.elements.taskInput.value.trim());
        });
        
        // History tabs
        this.elements.historyTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                this.elements.historyTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.renderHistory(tab.dataset.period);
            });
        });
        
        // Initialize audio context on first user interaction
        document.addEventListener('click', () => this.initAudio(), { once: true });
    }
    
    initAudio() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
    }
    
    playNotificationSound(type = 'complete') {
        if (!this.audioContext) {
            this.initAudio();
        }
        
        const ctx = this.audioContext;
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        
        if (type === 'complete') {
            // Pleasant completion chime
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
            oscillator.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.1);
            
            gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
            
            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + 0.5);
            
            // Second tone
            setTimeout(() => {
                const osc2 = ctx.createOscillator();
                const gain2 = ctx.createGain();
                osc2.connect(gain2);
                gain2.connect(ctx.destination);
                
                osc2.type = 'sine';
                osc2.frequency.setValueAtTime(659.25, ctx.currentTime);
                gain2.gain.setValueAtTime(0.3, ctx.currentTime);
                gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
                
                osc2.start(ctx.currentTime);
                osc2.stop(ctx.currentTime + 0.5);
            }, 150);
        } else if (type === 'break') {
            // Gentle break start sound
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(440, ctx.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.2);
            
            gainNode.gain.setValueAtTime(0.2, ctx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
            
            oscillator.start(ctx.currentTime);
            oscillator.stop(ctx.currentTime + 0.4);
        }
    }
    
    switchMode(mode) {
        this.currentMode = mode;
        this.timeLeft = this.modes[mode].time;
        this.isRunning = false;
        this.clearInterval();
        
        // Update UI
        this.elements.modeBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === mode);
        });
        
        // Update body class for background color
        document.body.className = `mode-${mode}`;
        
        this.updateDisplay();
        this.updateProgress();
        this.updateControls();
    }
    
    toggleTimer() {
        if (this.isRunning) {
            this.pauseTimer();
        } else {
            this.startTimer();
        }
    }
    
    startTimer() {
        this.isRunning = true;
        this.updateControls();
        document.querySelector('.timer-section').classList.add('timer-running');
        
        this.interval = setInterval(() => {
            this.timeLeft--;
            this.updateDisplay();
            this.updateProgress();
            
            if (this.timeLeft <= 0) {
                this.completeTimer();
            }
        }, 1000);
    }
    
    pauseTimer() {
        this.isRunning = false;
        this.clearInterval();
        this.updateControls();
        document.querySelector('.timer-section').classList.remove('timer-running');
    }
    
    resetTimer() {
        this.isRunning = false;
        this.clearInterval();
        this.timeLeft = this.modes[this.currentMode].time;
        document.querySelector('.timer-section').classList.remove('timer-running');
        this.updateDisplay();
        this.updateProgress();
        this.updateControls();
    }
    
    skipTimer() {
        this.completeTimer();
    }
    
    completeTimer() {
        this.isRunning = false;
        this.clearInterval();
        document.querySelector('.timer-section').classList.remove('timer-running');
        
        // Play sound
        this.playNotificationSound(this.currentMode === 'work' ? 'complete' : 'break');
        
        // Update stats if work session completed
        if (this.currentMode === 'work') {
            this.incrementStats();
        }
        
        // Auto-switch to next mode
        this.autoSwitchMode();
    }
    
    autoSwitchMode() {
        if (this.currentMode === 'work') {
            // After work, take a break
            const sessionsToday = this.getTodaySessions();
            if (sessionsToday % 4 === 0) {
                this.switchMode('longBreak');
            } else {
                this.switchMode('shortBreak');
            }
        } else {
            // After break, go back to work
            this.switchMode('work');
        }
    }
    
    clearInterval() {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
        }
    }
    
    updateDisplay() {
        const minutes = Math.floor(this.timeLeft / 60);
        const seconds = this.timeLeft % 60;
        this.elements.time.textContent = 
            `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        this.elements.modeLabel.textContent = this.modes[this.currentMode].label;
    }
    
    updateProgress() {
        const totalTime = this.modes[this.currentMode].time;
        const progress = (totalTime - this.timeLeft) / totalTime;
        const offset = this.circumference - (progress * this.circumference);
        this.elements.progressRing.style.strokeDashoffset = offset;
    }
    
    updateControls() {
        if (this.isRunning) {
            this.elements.playIcon.classList.add('hidden');
            this.elements.pauseIcon.classList.remove('hidden');
            this.elements.toggleBtn.title = 'Pause';
        } else {
            this.elements.playIcon.classList.remove('hidden');
            this.elements.pauseIcon.classList.add('hidden');
            this.elements.toggleBtn.title = 'Start';
        }
    }
    
    setTask(task) {
        this.currentTask = task;
        if (task) {
            this.elements.currentTask.textContent = task;
            this.elements.currentTask.classList.add('show');
        } else {
            this.elements.currentTask.classList.remove('show');
        }
    }
    
    // Stats and Storage
    loadStats() {
        const defaultStats = {
            totalSessions: 0,
            todaySessions: 0,
            lastDate: new Date().toDateString(),
            streak: 0,
            history: {}
        };
        
        try {
            const saved = localStorage.getItem('pomodoroPro_stats');
            return saved ? { ...defaultStats, ...JSON.parse(saved) } : defaultStats;
        } catch (e) {
            return defaultStats;
        }
    }
    
    saveStats() {
        try {
            localStorage.setItem('pomodoroPro_stats', JSON.stringify(this.stats));
        } catch (e) {
            console.error('Failed to save stats:', e);
        }
    }
    
    checkNewDay() {
        const today = new Date().toDateString();
        if (this.stats.lastDate !== today) {
            const lastDate = new Date(this.stats.lastDate);
            const currentDate = new Date(today);
            const diffDays = (currentDate - lastDate) / (1000 * 60 * 60 * 24);
            
            // Reset today's count
            this.stats.todaySessions = 0;
            
            // Update streak
            if (diffDays === 1 && this.stats.todaySessions > 0) {
                // Continued streak
            } else if (diffDays > 1) {
                // Streak broken
                this.stats.streak = 0;
            }
            
            this.stats.lastDate = today;
            this.saveStats();
            this.updateStats();
        }
    }
    
    incrementStats() {
        const today = new Date().toDateString();
        this.stats.totalSessions++;
        this.stats.todaySessions++;
        
        // Update streak
        if (this.stats.todaySessions === 1) {
            const lastDate = new Date(this.stats.lastDate);
            const currentDate = new Date(today);
            const diffDays = (currentDate - lastDate) / (1000 * 60 * 60 * 24);
            
            if (diffDays <= 1) {
                this.stats.streak++;
            } else {
                this.stats.streak = 1;
            }
        }
        
        // Record in history
        if (!this.stats.history[today]) {
            this.stats.history[today] = 0;
        }
        this.stats.history[today]++;
        
        this.stats.lastDate = today;
        this.saveStats();
        this.updateStats();
        this.renderHistory('daily');
    }
    
    getTodaySessions() {
        this.checkNewDay();
        return this.stats.todaySessions;
    }
    
    updateStats() {
        this.elements.todayCount.textContent = this.stats.todaySessions;
        this.elements.totalCount.textContent = this.stats.totalSessions;
        this.elements.streakCount.textContent = this.stats.streak;
    }
    
    // History Chart
    renderHistory(period) {
        const chart = this.elements.historyChart;
        chart.innerHTML = '';
        
        if (period === 'daily') {
            this.renderDailyChart(chart);
        } else {
            this.renderWeeklyChart(chart);
        }
    }
    
    renderDailyChart(container) {
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const today = new Date();
        const maxValue = Math.max(1, ...Object.values(this.stats.history));
        
        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);
            const dateStr = date.toDateString();
            const dayName = i === 0 ? 'Today' : days[date.getDay()];
            const value = this.stats.history[dateStr] || 0;
            const height = Math.max(4, (value / maxValue) * 80);
            
            const bar = document.createElement('div');
            bar.className = 'chart-bar';
            bar.innerHTML = `
                <div class="bar-fill work" style="height: ${height}px;" title="${value} sessions"></div>
                <span class="bar-label">${dayName}</span>
            `;
            container.appendChild(bar);
        }
    }
    
    renderWeeklyChart(container) {
        const weeks = [];
        const today = new Date();
        const maxValue = Math.max(1, ...Object.values(this.stats.history));
        
        // Group by week
        for (let i = 3; i >= 0; i--) {
            const weekStart = new Date(today);
            weekStart.setDate(weekStart.getDate() - (i * 7 + weekStart.getDay()));
            const weekKey = weekStart.toDateString();
            
            let weekTotal = 0;
            for (let j = 0; j < 7; j++) {
                const date = new Date(weekStart);
                date.setDate(date.getDate() + j);
                weekTotal += this.stats.history[date.toDateString()] || 0;
            }
            
            weeks.push({
                label: i === 0 ? 'This Week' : `-${i}w`,
                value: weekTotal
            });
        }
        
        const maxWeekValue = Math.max(1, ...weeks.map(w => w.value));
        
        weeks.forEach(week => {
            const height = Math.max(4, (week.value / maxWeekValue) * 80);
            const bar = document.createElement('div');
            bar.className = 'chart-bar';
            bar.innerHTML = `
                <div class="bar-fill work" style="height: ${height}px;" title="${week.value} sessions"></div>
                <span class="bar-label">${week.label}</span>
            `;
            container.appendChild(bar);
        });
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new PomodoroPro();
});
