document.addEventListener('DOMContentLoaded', function () {
    // These would be declared globally to be accessible for updates
    let usageChartObj = null;
    let riskChartObj = null;

    // Initial Data
    const initialUsageData = {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        datasets: [{
            label: 'Active Users',
            data: [450, 520, 680, 750, 850, 856],
            borderColor: 'rgba(33, 128, 141, 1)',
            backgroundColor: 'rgba(33, 128, 141, 0.1)',
            fill: true
        }, {
            label: 'Assessments Taken',
            data: [120, 150, 200, 280, 350, 380],
            borderColor: 'rgba(230, 129, 97, 1)',
            backgroundColor: 'rgba(230, 129, 97, 0.1)',
            fill: true
        }]
    };

    const initialRiskData = {
        labels: ['Minimal', 'Mild', 'Moderate', 'Severe'],
        datasets: [{
            data: [45, 30, 20, 5],
            backgroundColor: [
                'rgba(45, 166, 178, 1)', 
                'rgba(230, 129, 97, 1)', 
                'rgba(168, 75, 47, 1)', 
                'rgba(192, 21, 47, 1)'
            ]
        }]
    };

    // --- INITIALIZATION ---
    initializeCharts(initialUsageData, initialRiskData);
    populateTables();
    setupEventListeners();

    // --- EVENT LISTENERS ---
    function setupEventListeners() {
        // Logout
        document.getElementById('logoutBtn').addEventListener('click', () => {
            console.log('User logged out');
            // Add actual logout logic here
        });

        // Chart Filters
        document.getElementById('applyFiltersBtn').addEventListener('click', handleFilter);

        // Doctor Modal
        const modal = document.getElementById('doctorModal');
        document.getElementById('addDoctorBtn').addEventListener('click', () => modal.classList.remove('hidden'));
        document.getElementById('closeModalBtn').addEventListener('click', () => modal.classList.add('hidden'));
        document.getElementById('doctorForm').addEventListener('submit', handleAddDoctor);
        
        // Doctor table actions (using event delegation)
        document.getElementById('doctorsTableBody').addEventListener('click', function(e) {
            if (e.target.classList.contains('btn-remove-doctor')) {
                // In a real app, you'd confirm this action
                e.target.closest('tr').remove();
            }
        });
    }

    // --- CHART FUNCTIONS ---
    function initializeCharts(usageData, riskData) {
        updateUsageChart(usageData);
        updateRiskChart(riskData);
    }
    
    function updateUsageChart(data) {
        const ctx = document.getElementById('usageChart');
        if (!ctx) return;
        if (usageChartObj) {
            usageChartObj.destroy();
        }
        usageChartObj = new Chart(ctx, {
            type: 'line',
            data: data,
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
        });
    }

    function updateRiskChart(data) {
        const ctx = document.getElementById('riskChart');
        if (!ctx) return;
        if (riskChartObj) {
            riskChartObj.destroy();
        }
        riskChartObj = new Chart(ctx, {
            type: 'doughnut',
            data: data,
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
    }

    // --- EVENT HANDLERS ---
    function handleFilter() {
        const year = document.getElementById('filterYear').selectedOptions[0].text;
        const dept = document.getElementById('filterDept').selectedOptions[0].text;

        const cohortName = (year === 'All Years' && dept === 'All Departments') 
            ? 'All Students' 
            : `${year}, ${dept}`;

        document.getElementById('usageChartTitle').innerText = `Usage Analytics (${cohortName})`;
        document.getElementById('riskChartTitle').innerText = `Risk Level Distribution (${cohortName})`;

        // Simulate fetching new data based on filters
        const newUsageData = {
            ...initialUsageData,
            datasets: initialUsageData.datasets.map(ds => ({
                ...ds,
                data: ds.data.map(d => Math.round(d * (0.5 + Math.random() * 0.5))) // Randomize data for demo
            }))
        };

        const newRiskData = {
            ...initialRiskData,
            datasets: [{
                ...initialRiskData.datasets[0],
                data: [Math.random() * 50, Math.random() * 30, Math.random() * 20, Math.random() * 10] // Randomize data for demo
            }]
        };

        updateUsageChart(newUsageData);
        updateRiskChart(newRiskData);
    }
    
    function handleAddDoctor(e) {
        e.preventDefault();
        const name = document.getElementById('doctorName').value;
        const dept = document.getElementById('doctorDept').value;
        const email = document.getElementById('doctorEmail').value;
        const id = 'DOC' + Math.floor(1000 + Math.random() * 9000);

        const newRow = `
            <tr>
                <td>${id}</td>
                <td>${name}</td>
                <td>${dept}</td>
                <td>${email}</td>
                <td>
                    <button class="btn btn--secondary btn--sm">Edit</button>
                    <button class="btn btn--danger btn--sm btn-remove-doctor">Remove</button>
                </td>
            </tr>
        `;
        document.getElementById('doctorsTableBody').insertAdjacentHTML('beforeend', newRow);
        
        document.getElementById('doctorModal').classList.add('hidden');
        e.target.reset();
    }
    
    // --- MOCK DATA POPULATION ---
    function populateTables() {
        const reportsData = [
            { id: '#RPT789', type: 'Student Behavior', subject: 'Anonymized Student', date: '2025-09-12', status: 'open' },
            { id: '#RPT788', type: 'Technical Glitch', subject: 'Chat Module Lag', date: '2025-09-11', status: 'closed' },
            { id: '#RPT787', type: 'Student Behavior', subject: 'Anonymized Student', date: '2025-09-10', status: 'open' }
        ];
        
        const doctorsData = [
            { id: 'DOC1023', name: 'Dr. Emily Carter', dept: 'Psychology', email: 'e.carter@clinic.com' },
            { id: 'DOC1024', name: 'Dr. Ben Sharma', dept: 'Psychiatry', email: 'b.sharma@clinic.com' }
        ];

        const reportsTableBody = document.getElementById('reportsTableBody');
        reportsData.forEach(r => {
            reportsTableBody.innerHTML += `
                <tr>
                    <td>${r.id}</td>
                    <td>${r.type}</td>
                    <td>${r.subject}</td>
                    <td>${r.date}</td>
                    <td><span class="status-badge status-badge--${r.status}">${r.status}</span></td>
                    <td><button class="btn btn--secondary btn--sm">View</button></td>
                </tr>
            `;
        });
        
        const doctorsTableBody = document.getElementById('doctorsTableBody');
        doctorsData.forEach(d => {
            doctorsTableBody.innerHTML += `
                <tr>
                    <td>${d.id}</td>
                    <td>${d.name}</td>
                    <td>${d.dept}</td>
                    <td>${d.email}</td>
                    <td>
                        <button class="btn btn--secondary btn--sm">Edit</button>
                        <button class="btn btn--danger btn--sm btn-remove-doctor">Remove</button>
                    </td>
                </tr>
            `;
        });
    }

});

