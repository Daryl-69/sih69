document.addEventListener("DOMContentLoaded", function () {
  // Mock Data
  const mockPatients = [
    {
      id: "STU16624",
      name: "",
      risk: "Mild",
      assessmentHistory: {
        weekly: [12, 15, 14, 18, 16, 17, 15],
        monthly: [12, 15, 14, 18, 16, 17, 15, 19, 20, 18, 15, 14, 16, 18, 19, 21, 22, 20, 18, 17, 19, 20, 18, 16, 15, 17, 18, 19, 20, 18],
      },
      chatbotSummary: "Discussed exam stress and sleep difficulties. Provided mindfulness exercises.",
      resourceUsage: ["Guided Meditation", "Stress Management Techniques"],
    },
    {
      id: "STU16628",
      name: "",
      risk: "Minimal",
       assessmentHistory: {
        weekly: [8, 9, 7, 6, 8, 7, 9],
        monthly: [8, 9, 7, 6, 8, 7, 9, 10, 11, 9, 8, 7, 6, 8, 9, 10, 11, 10, 9, 8, 7, 9, 10, 11, 9, 8, 7, 6, 8, 9],
      },
      chatbotSummary: "Inquired about healthy eating habits and campus events.",
      resourceUsage: ["Nutrition Guide", "Event Calendar"],
    },
    {
      id: "STU789",
      name: "",
      risk: "Severe",
       assessmentHistory: {
        weekly: [22, 24, 25, 23, 26, 28, 27],
        monthly: [22, 24, 25, 23, 26, 28, 27, 25, 24, 26, 28, 29, 30, 28, 27, 26, 28, 29, 27, 25, 26, 28, 29, 30, 28, 27, 26, 28, 29, 30],
      },
      chatbotSummary: "Expressed feelings of hopelessness and isolation. Crisis protocol was triggered.",
      resourceUsage: ["Emergency Hotline Info", "Urgent Counseling Booking"],
    },
    {
      id: "STU456",
      name: "",
      risk: "Moderate",
      assessmentHistory: {
        weekly: [18, 19, 21, 20, 22, 21, 19],
        monthly: [18, 19, 21, 20, 22, 21, 19, 18, 17, 19, 20, 22, 23, 21, 20, 19, 20, 22, 21, 19, 18, 20, 21, 22, 23, 21, 20, 19, 20, 22],
      },
      chatbotSummary: "Frequent conversations about social anxiety and difficulty making friends.",
      resourceUsage: ["Social Skills Guide", "Building Confidence Workshop"],
    },
     {
      id: "STU1625",
      name: "",
      risk: "Mild",
       assessmentHistory: {
        weekly: [14, 15, 13, 16, 15, 14, 13],
        monthly: [14, 15, 13, 16, 15, 14, 13, 12, 11, 13, 14, 15, 16, 14, 13, 12, 14, 15, 13, 14, 15, 16, 14, 13, 12, 11, 13, 14, 15, 13],
      },
      chatbotSummary: "Asked for tips on time management and procrastination.",
      resourceUsage: ["Time Management Planner", "Study Skills Video"],
    },
  ];

  const mockAppointments = [
    {
      patientId: "STU16624",
      date: "Today",
      time: "10:00 AM",
      mode: "Online",
    },
    {
      patientId: "STU16628",
      date: "Today",
      time: "11:30 AM",
      mode: "Offline",
    },
    {
      patientId: "STU456",
      date: "Today",
      time: "2:00 PM",
      mode: "Online",
    },
   {
      patientId: "STU16628",
      date: "Today",
      time: "8:30 PM",
      mode: "Offline",
    },
  ];

  // Authentication Gate
  const isLoggedIn = sessionStorage.getItem('isLoggedIn') === 'true';
  const userType = sessionStorage.getItem('userType');

  if (!isLoggedIn || userType !== 'doctor') {
    window.location.replace("login.html");
    return;
  }

  initializeApp(mockPatients, mockAppointments);
});

function initializeApp(patients, appointments) {
  feather.replace();

  renderAppointments(appointments, patients);
  renderHighPriorityCases(patients);
  renderPatientCaseList(patients);

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      sessionStorage.clear();
      window.location.href = 'login.html'; 
    });
  }

  const patientSearch = document.getElementById('patientSearch');
  patientSearch.addEventListener('input', (e) => {
      const searchTerm = e.target.value.toLowerCase();
      const filteredPatients = patients.filter(p => 
          p.name.toLowerCase().includes(searchTerm) || 
          p.id.toLowerCase().includes(searchTerm)
      );
      renderPatientCaseList(filteredPatients);
  });

  // Patient Summary Modal Handling
  const summaryModal = document.getElementById("patientSummaryModal");
  const closeSummaryModalBtn = document.getElementById("closeModalBtn");
  closeSummaryModalBtn.onclick = () => summaryModal.classList.add("hidden");

  // Report Student Modal Handling
  const reportModal = document.getElementById("reportStudentModal");
  const closeReportModalBtn = document.getElementById("closeReportModalBtn");
  const reportForm = document.getElementById("reportForm");
  closeReportModalBtn.onclick = () => reportModal.classList.add("hidden");

  window.onclick = (event) => {
    if (event.target == summaryModal) summaryModal.classList.add("hidden");
    if (event.target == reportModal) reportModal.classList.add("hidden");
  };

  reportForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const reason = reportForm.querySelector('input[name="reportReason"]:checked').value;
      const comments = document.getElementById('reportComments').value;
      const patientId = reportForm.dataset.patientId;

      console.log(`Report Submitted for ${patientId}:`);
      console.log(`Reason: ${reason}`);
      console.log(`Comments: ${comments}`);
      
      reportModal.classList.add('hidden');
      reportForm.reset();
      // Here you would typically send the report to a server.
      // A small confirmation message could be shown.
  });
}

function renderAppointments(appointments, patients) {
  const appointmentsList = document.getElementById("appointmentsList");
  appointmentsList.innerHTML = ""; 

  if(appointments.length === 0){
      appointmentsList.innerHTML = `<p class="empty-state">No upcoming appointments.</p>`;
      return;
  }

  appointments.forEach((apt) => {
    const patient = patients.find((p) => p.id === apt.patientId);
    const modeIcon = apt.mode === "Online" 
      ? `<i data-feather="video" class="icon-online"></i>` 
      : `<i data-feather="briefcase" class="icon-offline"></i>`;
    
    const item = document.createElement("div");
    item.className = "activity-item";
    item.innerHTML = `
        <div class="appointment-details">
            <span class="activity-date">${apt.date}, ${apt.time}</span>
            <span class="activity-desc">with ${patient ? patient.name : 'Unknown'} (${apt.patientId})</span>
        </div>
        <div class="appointment-mode" title="${apt.mode}">
            ${modeIcon}
            <span>${apt.mode}</span>
        </div>`;
    appointmentsList.appendChild(item);
  });
  feather.replace();
}

function renderHighPriorityCases(patients) {
  const highPriorityList = document.getElementById("highPriorityList");
  highPriorityList.innerHTML = "";

  const priorityPatients = patients.filter(
    (p) => p.risk === "Severe" || p.risk === "Moderate"
  ).sort((a, b) => (a.risk === 'Severe' ? -1 : 1));

  if(priorityPatients.length === 0){
      highPriorityList.innerHTML = `<p class="empty-state">No high-priority cases.</p>`;
      return;
  }

  priorityPatients.forEach((patient) => {
    const alertType = patient.risk === "Severe" ? "alert--error" : "alert--warning";
    const reason = patient.risk === "Severe" ? "Severe assessment results" : "Elevated scores";
    
    const alertDiv = document.createElement("div");
    alertDiv.className = `alert ${alertType}`;
    alertDiv.innerHTML = `
        <strong>${patient.name} (${patient.id})</strong>
        <span>Reason: ${reason}</span>`;
    highPriorityList.appendChild(alertDiv);
  });
}

function renderPatientCaseList(patients) {
    const patientCaseList = document.getElementById('patientCaseList');
    patientCaseList.innerHTML = '';

    if (patients.length === 0) {
        patientCaseList.innerHTML = `<p class="empty-state">No patients found.</p>`;
        return;
    }

    patients.forEach(patient => {
        const item = document.createElement('div');
        item.className = 'patient-item';
        item.innerHTML = `
            <div class="patient-info">
                <span class="patient-name">${patient.name}</span>
                <span class="patient-id">${patient.id}</span>
            </div>
            <div class="patient-actions">
                <span class="status status--${patient.risk.toLowerCase()}">${patient.risk}</span>
                <button class="btn btn--secondary btn--sm view-summary-btn" data-patient-id="${patient.id}">View Summary</button>
                <button class="btn btn--danger btn--sm report-student-btn" data-patient-id="${patient.id}" data-patient-name="${patient.name}">Report</button>
            </div>
        `;
        patientCaseList.appendChild(item);
    });

    document.querySelectorAll('.view-summary-btn').forEach(button => {
        button.addEventListener('click', () => {
            const patientId = button.getAttribute('data-patient-id');
            openSummaryModal(patientId, patients);
        });
    });

    document.querySelectorAll('.report-student-btn').forEach(button => {
        button.addEventListener('click', (e) => {
            const patientId = e.currentTarget.getAttribute('data-patient-id');
            const patientName = e.currentTarget.getAttribute('data-patient-name');
            openReportModal(patientId, patientName);
        });
    });
}

let trendChart = null; 

function openSummaryModal(patientId, patients) {
    const modal = document.getElementById('patientSummaryModal');
    const patient = patients.find(p => p.id === patientId);
    if (!patient) return;

    document.getElementById('modalPatientName').textContent = `Summary for ${patient.name} (${patient.id})`;
    document.getElementById('chatbotSummary').textContent = patient.chatbotSummary;
    
    const resourceList = document.getElementById('resourceUsageList');
    resourceList.innerHTML = patient.resourceUsage.map(r => `<li>${r}</li>`).join('');

    const reportPeriodSelect = document.getElementById('reportPeriod');
    
    const updateChart = () => {
        const period = reportPeriodSelect.value;
        const data = patient.assessmentHistory[period];
        const labels = period === 'weekly' 
            ? ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7']
            : Array.from({length: 30}, (_, i) => `Day ${i + 1}`);

        if (trendChart) {
            trendChart.destroy();
        }

        const ctx = document.getElementById('assessmentTrendChart').getContext('2d');
        trendChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Assessment Score',
                    data: data,
                    borderColor: 'rgba(59, 130, 246, 1)',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    fill: true,
                    tension: 0.3
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } }, plugins: { legend: { display: false } } }
        });
    };

    reportPeriodSelect.onchange = updateChart;
    updateChart();

    modal.classList.remove('hidden');
}

function openReportModal(patientId, patientName) {
    const reportModal = document.getElementById('reportStudentModal');
    const modalTitle = document.getElementById('reportModalPatientName');
    const reportForm = document.getElementById('reportForm');
    
    modalTitle.textContent = `Report ${patientName} (${patientId})`;
    reportForm.dataset.patientId = patientId;
    reportForm.reset();

    reportModal.classList.remove('hidden');
}

