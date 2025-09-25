    <script>
        document.addEventListener('DOMContentLoaded', function() {
            // --- DATA ---
            const appData = {
                phq9_questions: {
                    en: [{"id": "PHQ9_Q1", "text": "Little interest or pleasure in doing things", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "PHQ9_Q2", "text": "Feeling down, depressed, or hopeless", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "PHQ9_Q3", "text": "Trouble falling or staying asleep, or sleeping too much", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "PHQ9_Q4", "text": "Feeling tired or having little energy", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "PHQ9_Q5", "text": "Poor appetite or overeating", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "PHQ9_Q6", "text": "Feeling bad about yourself — or that you are a failure", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "PHQ9_Q7", "text": "Trouble concentrating on things", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "PHQ9_Q8", "text": "Moving or speaking slowly or being restless", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "PHQ9_Q9", "text": "Thoughts that you would be better off dead", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}]
                },
                gad7_questions: {
                    en: [{"id": "GAD7_Q1", "text": "Feeling nervous, anxious or on edge", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "GAD7_Q2", "text": "Not being able to stop or control worrying", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "GAD7_Q3", "text": "Worrying too much about different things", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "GAD7_Q4", "text": "Trouble relaxing", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "GAD7_Q5", "text": "Being so restless that it is hard to sit still", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "GAD7_Q6", "text": "Becoming easily annoyed or irritable", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}, {"id": "GAD7_Q7", "text": "Feeling afraid as if something awful might happen", "options": ["Not at all (0)", "Several days (1)", "More than half the days (2)", "Nearly every day (3)"]}]
                },
                ai_responses: {
                    en: { supportive: "I understand. It's brave of you to share. Let's explore some ways to manage these feelings.", anxious: "Feeling anxious is tough. Let's try a simple breathing exercise. Breathe in for 4, hold for 4, out for 4.", sleep: "Sleep is so important. Let's talk about some sleep hygiene tips that might help.", exam: "Exam stress is very common. Let's break it down and find some strategies.", lonely: "Feeling lonely is difficult. I'm here to listen." }
                },
                counselors: [ {"id": "C001", "name": "Dr. Sarah Johnson", "specialization": "Anxiety and Depression"}, {"id": "C002", "name": "Dr. Rajesh Kumar", "specialization": "Student Counseling"}],
                resources: [
                    { category: "CBT Modules", items: [{ title: "Thought Record Exercise", description: "Track and analyze your thoughts", type: "Worksheet" }, { title: "Cognitive Restructuring", description: "Challenge negative thinking patterns", type: "Module" }] },
                    { category: "Mindfulness & Relaxation", items: [{ title: "Breathing Exercises for Anxiety", description: "Manage anxiety with breathing", type: "Video - 5 min" }, { title: "Mindfulness Meditation", description: "Guided meditation for stress", type: "Audio - 10 min" }] },
                    { category: "Educational Content", items: [{ title: "Understanding Depression", description: "Learn about symptoms and causes", type: "Article" }, { title: "Managing Academic Stress", description: "Tips for handling college pressure", type: "Guide" }] },
                    { category: "Peer Support", items: [{ title: "Student Success Stories", description: "Read how others overcame challenges", type: "Stories" }, { title: "Support Group Directory", description: "Find peer support groups", type: "Directory" }] }
                ]
            };

            // --- STATE ---
            let currentAssessment = null;
            let currentQuestionIndex = 0;
            let assessmentAnswers = [];
            let selectedCounselor = null;
            let selectedDate = null;
            let selectedTime = null;
            let bookingStep = 0;
            let currentMonth = new Date().getMonth();
            let currentYear = new Date().getFullYear();
            
            // --- CORE FUNCTIONS ---
            function showScreen(screenId) {
                document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
                const targetScreen = document.getElementById(screenId);
                if (targetScreen) targetScreen.classList.add('active');
                
                document.querySelectorAll('nav a').forEach(a => a.classList.remove('active'));
                const activeLink = document.querySelector(`nav a[data-screen="${screenId}"]`);
                if(activeLink) activeLink.classList.add('active');
                
                window.scrollTo(0, 0);
            }

            function setupNavigation() {
                document.querySelectorAll('[data-screen]').forEach(el => {
                    el.addEventListener('click', (e) => {
                       e.preventDefault();
                       showScreen(el.dataset.screen);
                    });
                });
                document.querySelectorAll('.back-btn').forEach(btn => {
                    btn.addEventListener('click', () => showScreen('dashboardScreen'));
                });
            }

            function handleLogout() {
                alert('You have been logged out.');
                showScreen('dashboardScreen');
            }
            
            function setupAssessment() {
                document.querySelectorAll('.assessment-option button').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        startAssessment(e.target.closest('.assessment-option').dataset.type);
                    });
                });
                document.getElementById('nextQuestion')?.addEventListener('click', nextQuestion);
                document.getElementById('prevQuestion')?.addEventListener('click', prevQuestion);
                document.getElementById('retakeAssessment')?.addEventListener('click', resetAssessment);
            }

            function startAssessment(type) {
                currentAssessment = type;
                currentQuestionIndex = 0;
                assessmentAnswers = [];
                showAssessmentStep('assessmentQuestions');
                displayQuestion();
            }

            function displayQuestion() {
                const questions = currentAssessment === 'phq9' ? appData.phq9_questions.en : appData.gad7_questions.en;
                const question = questions[currentQuestionIndex];
                document.getElementById('questionText').textContent = question.text;
                const optionsContainer = document.getElementById('questionOptions');
                optionsContainer.innerHTML = '';
                question.options.forEach((option, index) => {
                    const optDiv = document.createElement('div');
                    optDiv.className = 'question-option';
                    optDiv.textContent = option;
                    optDiv.onclick = () => selectOption(optDiv, index);
                    if (assessmentAnswers[currentQuestionIndex] === index) optDiv.classList.add('selected');
                    optionsContainer.appendChild(optDiv);
                });
                updateProgress();
                updateNavigationButtons();
            }

            function selectOption(el, value) {
                document.querySelectorAll('.question-option').forEach(opt => opt.classList.remove('selected'));
                el.classList.add('selected');
                assessmentAnswers[currentQuestionIndex] = value;
                updateNavigationButtons();
            }
            
            function nextQuestion() {
                 const questions = currentAssessment === 'phq9' ? appData.phq9_questions.en : appData.gad7_questions.en;
                 if (currentQuestionIndex < questions.length - 1) {
                     currentQuestionIndex++;
                     displayQuestion();
                 } else {
                     calculateResults();
                 }
            }
            
            function prevQuestion() {
                if (currentQuestionIndex > 0) {
                    currentQuestionIndex--;
                    displayQuestion();
                }
            }

            function updateProgress() {
                const questions = currentAssessment === 'phq9' ? appData.phq9_questions.en : appData.gad7_questions.en;
                const progress = ((currentQuestionIndex + 1) / questions.length) * 100;
                document.querySelector('.progress-fill').style.width = `${progress}%`;
            }

            function updateNavigationButtons() {
                document.getElementById('prevQuestion').disabled = currentQuestionIndex === 0;
                document.getElementById('nextQuestion').disabled = assessmentAnswers[currentQuestionIndex] === undefined;
            }

            function calculateResults() {
                const totalScore = assessmentAnswers.reduce((sum, answer) => sum + (answer || 0), 0);
                const maxScore = currentAssessment === 'phq9' ? 27 : 21;
                let riskLevel, riskClass, recommendations;

                if (currentAssessment === 'phq9') { // Depression
                    if (totalScore <= 4) {
                        riskLevel = 'Minimal Depression'; riskClass = 'risk-minimal';
                        recommendations = ['Continue with healthy lifestyle habits', 'Stay connected with friends and family'];
                    } else if (totalScore <= 9) {
                        riskLevel = 'Mild Depression'; riskClass = 'risk-mild';
                        recommendations = ['Practice stress management techniques', 'Monitor your mood regularly', 'Consider CBT exercises from our Resource Library'];
                    } else if (totalScore <= 14) {
                        riskLevel = 'Moderate Depression'; riskClass = 'risk-moderate';
                        recommendations = ['Strongly recommend professional counseling', 'Use our AI chat support for daily guidance', 'Practice mindfulness and relaxation techniques'];
                    } else {
                        riskLevel = 'Severe Depression'; riskClass = 'risk-severe';
                        recommendations = ['Immediate professional help is recommended', 'Contact our crisis helpline if needed', 'Book an urgent appointment with a counselor'];
                    }
                } else { // GAD-7 Anxiety
                    if (totalScore <= 4) {
                        riskLevel = 'Minimal Anxiety'; riskClass = 'risk-minimal';
                        recommendations = ['Continue with healthy coping strategies', 'Practice relaxation techniques'];
                    } else if (totalScore <= 9) {
                        riskLevel = 'Mild Anxiety'; riskClass = 'risk-mild';
                        recommendations = ['Learn anxiety management techniques from our resources', 'Practice breathing exercises regularly', 'Consider counseling support'];
                    } else if (totalScore <= 14) {
                        riskLevel = 'Moderate Anxiety'; riskClass = 'risk-moderate';
                        recommendations = ['Professional counseling is recommended', 'Practice CBT techniques for anxiety', 'Use our mindfulness resources'];
                    } else {
                        riskLevel = 'Severe Anxiety'; riskClass = 'risk-severe';
                        recommendations = ['Immediate professional help is needed', 'Book an urgent counseling appointment', 'Contact crisis support if overwhelmed'];
                    }
                }
                displayResults(totalScore, maxScore, riskLevel, riskClass, recommendations);
            }

            function displayResults(score, maxScore, riskLevel, riskClass, recommendations) {
                document.getElementById('resultTitle').textContent = `${currentAssessment.toUpperCase()} Results`;
                document.getElementById('scoreNumber').textContent = score;
                document.getElementById('scoreTotal').textContent = ` / ${maxScore}`;
                const riskEl = document.getElementById('riskLevel');
                riskEl.textContent = riskLevel;
                riskEl.className = `risk-level ${riskClass}`;
                const recommendationsList = document.getElementById('recommendationsList');
                recommendationsList.innerHTML = '';
                recommendations.forEach(rec => {
                    const item = document.createElement('div');
                    item.className = 'recommendation-item';
                    item.textContent = rec;
                    recommendationsList.appendChild(item);
                });
                showAssessmentStep('assessmentResults');
            }

            function showAssessmentStep(stepId) {
                document.querySelectorAll('.assessment-step').forEach(s => s.classList.remove('active'));
                document.getElementById(stepId).classList.add('active');
            }

            function resetAssessment() { showAssessmentStep('assessmentSelection'); }
            
            function setupChat() {
                const chatInput = document.getElementById('chatInput');
                const sendBtn = document.getElementById('sendMessage');
                sendBtn?.addEventListener('click', sendMessage);
                chatInput?.addEventListener('keypress', e => e.key === 'Enter' && sendMessage());
                document.querySelectorAll('.quick-response').forEach(btn => {
                    btn.addEventListener('click', () => {
                        chatInput.value = btn.dataset.message;
                        sendMessage();
                    });
                });
            }

            function sendMessage() {
                const input = document.getElementById('chatInput');
                if (!input.value.trim()) return;
                addMessage(input.value, 'user');
                setTimeout(() => addMessage(appData.ai_responses.en.supportive, 'bot'), 1000);
                input.value = '';
            }

            function addMessage(text, sender) {
                const messagesContainer = document.getElementById('chatMessages');
                const msgDiv = document.createElement('div');
                msgDiv.className = `message ${sender}-message`;
                msgDiv.innerHTML = `<div class="message-content"><p>${text}</p></div><span class="message-time">${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>`;
                messagesContainer.insertBefore(msgDiv, document.getElementById('typing-indicator'));
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }
            
            function generateResources() {
                const container = document.querySelector('#resourcesScreen .resources-categories');
                if (!container) return;
                container.innerHTML = appData.resources.map(cat => `
                    <div class="resource-category"><h3>${cat.category}</h3>
                        <div class="resource-grid">${cat.items.map(item => `
                            <div class="resource-item"><h4>${item.title}</h4><p>${item.description}</p><span class="resource-type">${item.type}</span></div>`
                        ).join('')}</div>
                    </div>`
                ).join('');
            }

            function generateCounselors() {
                const container = document.getElementById('counselorList');
                if (!container) return;
                container.innerHTML = appData.counselors.map(c => `
                    <div class="counselor-card"><h4>${c.name}</h4><p>${c.specialization}</p><button class="btn btn-primary select-counselor" data-id="${c.id}">Select</button></div>`
                ).join('');
                document.querySelectorAll('.select-counselor').forEach(btn => {
                    btn.addEventListener('click', () => {
                        selectedCounselor = appData.counselors.find(c => c.id === btn.dataset.id);
                        nextBookingStep();
                    });
                });
            }

            function setupBooking() {
                document.getElementById('nextStep')?.addEventListener('click', nextBookingStep);
                document.getElementById('prevStep')?.addEventListener('click', prevBookingStep);
                document.getElementById('confirmBooking')?.addEventListener('click', confirmBooking);
                document.getElementById('prevMonth')?.addEventListener('click', () => navigateMonth(-1));
                document.getElementById('nextMonth')?.addEventListener('click', () => navigateMonth(1));
                document.querySelectorAll('input[name="appointmentType"]').forEach(radio => {
                    radio.addEventListener('change', updateBookingNavigation);
                });
            }
            
            function generateCalendar() {
                const calendarGrid = document.getElementById('calendarGrid');
                if (!calendarGrid) return;
                const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
                document.getElementById('currentMonth').textContent = `${monthNames[currentMonth]} ${currentYear}`;
                calendarGrid.innerHTML = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div style="font-weight: 600; font-size: 0.8rem; color: var(--text-color-secondary);">${d}</div>`).join('');
                const firstDay = new Date(currentYear, currentMonth, 1).getDay();
                const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
                for (let i = 0; i < firstDay; i++) calendarGrid.insertAdjacentHTML('beforeend', '<div></div>');
                for (let day = 1; day <= daysInMonth; day++) {
                    const dayDiv = document.createElement('div');
                    dayDiv.className = 'calendar-day available';
                    dayDiv.textContent = day;
                    dayDiv.onclick = () => selectDate(day, dayDiv);
                    calendarGrid.appendChild(dayDiv);
                }
            }

            function navigateMonth(dir) {
                currentMonth += dir;
                if (currentMonth < 0) { currentMonth = 11; currentYear--; }
                if (currentMonth > 11) { currentMonth = 0; currentYear++; }
                generateCalendar();
            }

            function selectDate(day, el) {
                document.querySelectorAll('.calendar-day.selected').forEach(d => d.classList.remove('selected'));
                el.classList.add('selected');
                selectedDate = new Date(currentYear, currentMonth, day);
                generateTimeSlots();
                updateBookingNavigation();
            }

            function generateTimeSlots() {
                const container = document.getElementById('timeSlots');
                container.innerHTML = ['09:00', '10:00', '11:00', '14:00', '15:00'].map(time => `<div class="time-slot">${time}</div>`).join('');
                document.querySelectorAll('.time-slot').forEach(slot => {
                    slot.addEventListener('click', () => {
                        document.querySelectorAll('.time-slot.selected').forEach(s => s.classList.remove('selected'));
                        slot.classList.add('selected');
                        selectedTime = slot.textContent;
                        updateBookingNavigation();
                    });
                });
            }

            function nextBookingStep() {
                const steps = ['selectCounselor', 'selectDateTime', 'selectType', 'confirmation'];
                if(bookingStep >= steps.length - 1) return;
                document.getElementById(steps[bookingStep]).classList.remove('active');
                bookingStep++;
                document.getElementById(steps[bookingStep]).classList.add('active');
                if (bookingStep === 3) updateConfirmationSummary();
                updateBookingNavigation();
            }

            function prevBookingStep() {
                const steps = ['selectCounselor', 'selectDateTime', 'selectType', 'confirmation'];
                 if(bookingStep <= 0) return;
                document.getElementById(steps[bookingStep]).classList.remove('active');
                bookingStep--;
                document.getElementById(steps[bookingStep]).classList.add('active');
                updateBookingNavigation();
            }

            function updateBookingNavigation() {
                document.getElementById('prevStep').disabled = bookingStep === 0;
                let canProceed = false;
                if (bookingStep === 0) canProceed = !!selectedCounselor;
                else if (bookingStep === 1) canProceed = !!selectedDate && !!selectedTime;
                else if (bookingStep === 2) canProceed = !!document.querySelector('input[name="appointmentType"]:checked');
                document.getElementById('nextStep').style.display = bookingStep === 3 ? 'none' : 'inline-flex';
                document.getElementById('nextStep').disabled = !canProceed;
            }

            function updateConfirmationSummary() {
                document.getElementById('confirmedCounselor').textContent = selectedCounselor.name;
                document.getElementById('confirmedDate').textContent = selectedDate.toLocaleDateString();
                document.getElementById('confirmedTime').textContent = selectedTime;
                
                const selectedTypeLabel = document.querySelector('input[name="appointmentType"]:checked').closest('.appointment-type');
                const typeText = selectedTypeLabel.querySelector('h4').textContent;
                document.getElementById('confirmedType').textContent = typeText;
            }

            function confirmBooking() {
                document.getElementById('successModal').classList.remove('hidden');
            }
            
            function setupModal() {
                document.getElementById('closeModal')?.addEventListener('click', () => {
                    document.getElementById('successModal').classList.add('hidden');
                    resetBooking();
                    showScreen('dashboardScreen');
                });
            }

            function resetBooking() {
                bookingStep = 0; selectedCounselor = null; selectedDate = null; selectedTime = null;
                document.querySelectorAll('.booking-step').forEach((s, index) => {
                    if (index === 0) s.classList.add('active');
                    else s.classList.remove('active');
                });
                const radios = document.querySelectorAll('input[name="appointmentType"]');
                if (radios) radios.forEach(radio => radio.checked = false);
                updateBookingNavigation();
            }

            function initializeJourneyCharts(){
                // Mock data generation
                const generateFortyDayData = () => {
                    const data = [];
                    for(let i=0; i<40; i++) data.push(Math.floor(Math.random() * 15) + 3);
                    return data;
                }
                const fortyDayLabels = Array.from({length: 40}, (_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() - (39-i));
                    return `${d.getMonth()+1}/${d.getDate()}`;
                });
                
                const weeklyLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                const weeklyAnxiety = Array.from({length: 7}, () => Math.floor(Math.random() * 18));
                const weeklyDepression = Array.from({length: 7}, () => Math.floor(Math.random() * 22));

                const ctxFortyDay = document.getElementById('fortyDayChart')?.getContext('2d');
                if(ctxFortyDay) {
                    new Chart(ctxFortyDay, {
                        type: 'line',
                        data: {
                            labels: fortyDayLabels,
                            datasets: [{
                                label: 'Anxiety Score (GAD-7)',
                                data: generateFortyDayData(),
                                borderColor: 'rgba(99, 102, 241, 1)',
                                backgroundColor: 'rgba(99, 102, 241, 0.2)',
                                fill: true, tension: 0.4
                            }, {
                                label: 'Depression Score (PHQ-9)',
                                data: generateFortyDayData(),
                                borderColor: 'rgba(236, 72, 153, 1)',
                                backgroundColor: 'rgba(236, 72, 153, 0.2)',
                                fill: true, tension: 0.4
                            }]
                        },
                        options: { responsive: true, maintainAspectRatio: false }
                    });
                }

                const ctxWeekly = document.getElementById('weeklyRecapChart')?.getContext('2d');
                if(ctxWeekly){
                     new Chart(ctxWeekly, {
                        type: 'bar',
                        data: {
                            labels: weeklyLabels,
                            datasets: [{
                                label: 'Anxiety',
                                data: weeklyAnxiety,
                                backgroundColor: 'rgba(236, 72, 153, 0.7)',
                            },{
                                label: 'Depression',
                                data: weeklyDepression,
                                backgroundColor: 'rgba(16, 185, 129, 0.7)',
                            }]
                        },
                        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
                    });
                }
            }

            function initializeApp() {
                setupNavigation();
                setupAssessment();
                setupChat();
                generateResources();
                generateCounselors();
                setupBooking();
                generateCalendar();
                setupModal();
                initializeJourneyCharts();
            }

            initializeApp();