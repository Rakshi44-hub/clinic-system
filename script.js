/**
 * MediConnect Logic
 * Handles Authentication, Role Management, and Data Persistence
 */

const STORAGE_KEYS = {
    USERS: 'medi_users',
    CURRENT_USER: 'medi_current_user',
    APPOINTMENTS: 'medi_appointments'
};

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setupDateInputs();

    // Fix: Attach search listener explicitly to the input
    const searchInput = document.getElementById('search-specialty');
    if (searchInput) {
        searchInput.addEventListener('input', renderClinicList);
    }

    // Fix: Use Event Delegation for dynamically created "Book Visit" buttons
    const clinicsGrid = document.getElementById('clinics-grid');
    if (clinicsGrid) {
        clinicsGrid.addEventListener('click', (e) => {
            if (e.target.classList.contains('btn-book-visit')) {
                const clinicId = e.target.dataset.id;
                const clinicName = e.target.dataset.name;
                openBookingModal(clinicId, clinicName);
            }
        });
    }
});

// --- Real-Time Updates Listener ---
// This listens for changes in localStorage (from other tabs) and updates the UI immediately
window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEYS.APPOINTMENTS) {
        const user = JSON.parse(localStorage.getItem(STORAGE_KEYS.CURRENT_USER));
        if (user) {
            if (user.role === 'clinic') renderClinicAppointments();
            if (user.role === 'patient') renderPatientAppointments();
        }
    }
});

// --- Authentication & Routing ---

function switchAuthTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    
    if(tab === 'login') {
        document.querySelectorAll('.tab-btn')[0].classList.add('active');
        document.getElementById('login-form').classList.add('active');
    } else {
        document.querySelectorAll('.tab-btn')[1].classList.add('active');
        document.getElementById('signup-form').classList.add('active');
    }
}

function toggleSignupFields() {
    const role = document.querySelector('input[name="role"]:checked').value;
    const ptFields = document.getElementById('patient-fields');
    const clFields = document.getElementById('clinic-fields');
    const clInput = document.getElementById('cl-name');
    const ptInput = document.getElementById('pt-fullname');

    if(role === 'patient') {
        ptFields.classList.remove('hidden');
        clFields.classList.add('hidden');
        ptInput.required = true;
        clInput.required = false;
    } else {
        ptFields.classList.add('hidden');
        clFields.classList.remove('hidden');
        ptInput.required = false;
        clInput.required = true;
    }
}

// Register User
document.getElementById('signup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const role = document.querySelector('input[name="role"]:checked').value;
    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value.trim();
    
    // Get Existing Users
    const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    
    if(users.find(u => u.username === username)) {
        showError('signup-error', 'Username already exists!');
        return;
    }

    const newUser = {
        id: Date.now().toString(),
        username,
        password,
        role,
        details: role === 'patient' 
            ? {
                name: document.getElementById('pt-fullname').value,
                age: document.getElementById('pt-age').value,
                gender: document.getElementById('pt-gender').value
            }
            : {
                name: document.getElementById('cl-name').value,
                specialty: document.getElementById('cl-specialty').value,
                address: document.getElementById('cl-address').value
            }
    };

    users.push(newUser);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    
    showToast('Account Created! Please Login.');
    switchAuthTab('login');
    e.target.reset();
});

// Login User
document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const u = document.getElementById('login-username').value.trim();
    const p = document.getElementById('login-password').value.trim();

    const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const user = users.find(user => user.username === u && user.password === p);

    if(user) {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
        checkAuth();
    } else {
        showError('login-error', 'Invalid Credentials');
    }
});

function logout() {
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    window.location.reload();
}

function checkAuth() {
    const user = JSON.parse(localStorage.getItem(STORAGE_KEYS.CURRENT_USER));
    const authSection = document.getElementById('auth-section');
    const ptDash = document.getElementById('patient-dashboard');
    const clDash = document.getElementById('clinic-dashboard');

    // Reset Views
    authSection.classList.add('hidden');
    ptDash.classList.add('hidden');
    clDash.classList.add('hidden');

    if(!user) {
        authSection.classList.remove('hidden');
        authSection.classList.add('active-section');
    } else {
        authSection.classList.remove('active-section');
        if(user.role === 'patient') {
            ptDash.classList.remove('hidden');
            document.getElementById('pt-welcome-name').textContent = `Hi, ${user.details.name}`;
            loadPatientDashboard();
        } else {
            clDash.classList.remove('hidden');
            document.getElementById('cl-welcome-name').textContent = `Dr. at ${user.details.name}`;
            loadClinicDashboard();
        }
    }
}

// --- Patient Dashboard Functions ---

function switchPatientView(view) {
    document.querySelectorAll('.view-panel').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    
    document.getElementById(`view-${view}`).classList.add('active');
    // Highlight sidebar button (simple index based)
    const btns = document.querySelectorAll('.nav-btn');
    if(view === 'book') btns[0].classList.add('active');
    else btns[1].classList.add('active');
}

function loadPatientDashboard() {
    renderClinicList();
    renderPatientAppointments();
}

function renderClinicList() {
    const search = document.getElementById('search-specialty').value.toLowerCase();
    const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    const clinics = users.filter(u => u.role === 'clinic');
    
    const grid = document.getElementById('clinics-grid');
    grid.innerHTML = '';

    const filtered = clinics.filter(c => 
        c.details.name.toLowerCase().includes(search) || 
        c.details.specialty.toLowerCase().includes(search)
    );

    if(filtered.length === 0) {
        grid.innerHTML = '<p class="text-light">No clinics found matching criteria.</p>';
        return;
    }

    filtered.forEach(clinic => {
        const card = document.createElement('div');
        card.className = 'clinic-card';
        // Updated button to use data attributes for event delegation
        card.innerHTML = `
            <h3>${clinic.details.name}</h3>
            <span class="spec">${clinic.details.specialty}</span>
            <p><i class="fa-solid fa-location-dot"></i> ${clinic.details.address}</p>
            <button class="btn-primary btn-book-visit" data-id="${clinic.id}" data-name="${clinic.details.name}">Book Visit</button>
        `;
        grid.appendChild(card);
    });
}

// --- Appointment System ---

function openBookingModal(clinicId, clinicName) {
    document.getElementById('booking-modal').classList.remove('hidden');
    document.getElementById('modal-clinic-name').textContent = clinicName;
    document.getElementById('modal-clinic-id').value = clinicId;
}

function closeModal() {
    document.getElementById('booking-modal').classList.add('hidden');
}

document.getElementById('confirm-booking-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = JSON.parse(localStorage.getItem(STORAGE_KEYS.CURRENT_USER));
    const clinicId = document.getElementById('modal-clinic-id').value;
    
    const newAppt = {
        id: Date.now().toString(),
        patientId: user.id,
        patientName: user.details.name,
        patientAge: user.details.age,
        patientGender: user.details.gender,
        clinicId: clinicId,
        date: document.getElementById('book-date').value,
        time: document.getElementById('book-time').value,
        reason: document.getElementById('book-reason').value,
        status: 'pending' // pending, confirmed, rejected
    };

    const appts = JSON.parse(localStorage.getItem(STORAGE_KEYS.APPOINTMENTS) || '[]');
    appts.push(newAppt);
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(appts));

    closeModal();
    showToast('Appointment Request Sent!');
    e.target.reset();
    renderPatientAppointments();
});

function renderPatientAppointments() {
    const user = JSON.parse(localStorage.getItem(STORAGE_KEYS.CURRENT_USER));
    const appts = JSON.parse(localStorage.getItem(STORAGE_KEYS.APPOINTMENTS) || '[]');
    const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]'); // To get clinic names

    const myAppts = appts.filter(a => a.patientId === user.id);
    const tbody = document.getElementById('patient-appointments-list');
    tbody.innerHTML = '';

    myAppts.forEach(appt => {
        const clinic = users.find(u => u.id === appt.clinicId);
        const clinicName = clinic ? clinic.details.name : 'Unknown Clinic';
        
        // Handle "rescheduled" display logic
        let statusBadge = appt.status;
        let statusClass = appt.status;
        if(appt.status === 'rescheduled') {
            statusBadge = 'New Time Proposed';
            statusClass = 'pending'; // Re-use pending color scheme
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${clinicName}</strong><br><small>${appt.reason}</small></td>
            <td>${appt.date}</td>
            <td>${appt.time}</td>
            <td><span class="status-badge ${statusClass}">${statusBadge}</span></td>
            <td>
                ${appt.status === 'pending' || appt.status === 'rescheduled' ? `<button class="action-btn btn-reject" onclick="deleteAppt('${appt.id}')"><i class="fa-solid fa-trash"></i></button>` : '-'}
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// --- Clinic Dashboard Functions ---

function loadClinicDashboard() {
    renderClinicAppointments();
}

function renderClinicAppointments() {
    const user = JSON.parse(localStorage.getItem(STORAGE_KEYS.CURRENT_USER));
    const appts = JSON.parse(localStorage.getItem(STORAGE_KEYS.APPOINTMENTS) || '[]');
    
    // Filter for THIS clinic
    const myAppts = appts.filter(a => a.clinicId === user.id);
    
    // Calculate Stats
    document.getElementById('stat-total').innerText = myAppts.length;
    document.getElementById('stat-pending').innerText = myAppts.filter(a => a.status === 'pending' || a.status === 'rescheduled').length;
    
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('stat-today').innerText = myAppts.filter(a => a.date === today && a.status === 'confirmed').length;

    const tbody = document.getElementById('clinic-appointments-list');
    tbody.innerHTML = '';

    // Sort: Pending/Rescheduled first, then by date
    myAppts.sort((a, b) => {
        const pA = (a.status === 'pending' || a.status === 'rescheduled') ? 0 : 1;
        const pB = (b.status === 'pending' || b.status === 'rescheduled') ? 0 : 1;
        return pA - pB;
    });

    myAppts.forEach(appt => {
        const tr = document.createElement('tr');
        
        let statusDisplay = appt.status;
        let statusClass = appt.status;
        
        if (appt.status === 'rescheduled') {
            statusClass = 'pending'; // Visually warn
            statusDisplay = 'Rescheduled';
        }

        const isActionable = appt.status === 'pending' || appt.status === 'rescheduled';

        // Added Suggest Time Button
        const actions = isActionable 
            ? `<button class="action-btn btn-accept" title="Accept" onclick="updateStatus('${appt.id}', 'confirmed')"><i class="fa-solid fa-check"></i></button>
               <button class="action-btn btn-reject" title="Reject" onclick="updateStatus('${appt.id}', 'rejected')"><i class="fa-solid fa-xmark"></i></button>
               <button class="action-btn" style="background: #f59e0b;" title="Suggest New Time" onclick="rescheduleAppt('${appt.id}')"><i class="fa-solid fa-clock"></i></button>`
            : `<small class="text-light">${statusDisplay}</small>`;

        tr.innerHTML = `
            <td><strong>${appt.patientName}</strong><br><small>${appt.reason}</small></td>
            <td>${appt.patientAge} / ${appt.patientGender}</td>
            <td>${appt.date} <br> ${appt.time}</td>
            <td><span class="status-badge ${statusClass}">${statusDisplay}</span></td>
            <td>${actions}</td>
        `;
        tbody.appendChild(tr);
    });
}

function updateStatus(id, newStatus) {
    let appts = JSON.parse(localStorage.getItem(STORAGE_KEYS.APPOINTMENTS) || '[]');
    const index = appts.findIndex(a => a.id === id);
    if(index > -1) {
        appts[index].status = newStatus;
        localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(appts));
        renderClinicAppointments();
        showToast(`Appointment ${newStatus}`);
    }
}

// New Function to Handle Rescheduling
function rescheduleAppt(id) {
    // Simple prompt for now to avoid creating complex modal HTML
    let appts = JSON.parse(localStorage.getItem(STORAGE_KEYS.APPOINTMENTS) || '[]');
    const index = appts.findIndex(a => a.id === id);
    
    if (index > -1) {
        const oldDate = appts[index].date;
        const oldTime = appts[index].time;
        
        const newDate = prompt("Suggest new Date (YYYY-MM-DD):", oldDate);
        if (newDate === null) return; // Cancelled
        
        const newTime = prompt("Suggest new Time (HH:MM):", oldTime);
        if (newTime === null) return; // Cancelled

        if(newDate && newTime) {
            appts[index].date = newDate;
            appts[index].time = newTime;
            appts[index].status = 'rescheduled'; // Set status to rescheduled
            
            localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(appts));
            renderClinicAppointments();
            showToast('New time proposed to patient');
        } else {
            alert("Invalid date or time entered.");
        }
    }
}

function deleteAppt(id) {
    if(!confirm("Cancel this request?")) return;
    let appts = JSON.parse(localStorage.getItem(STORAGE_KEYS.APPOINTMENTS) || '[]');
    appts = appts.filter(a => a.id !== id);
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(appts));
    renderPatientAppointments();
}

// --- Utilities ---

function setupDateInputs() {
    const today = new Date().toISOString().split('T')[0];
    const dateInput = document.getElementById('book-date');
    if(dateInput) dateInput.min = today;
}

function showError(elemId, msg) {
    const el = document.getElementById(elemId);
    el.textContent = msg;
    setTimeout(() => el.textContent = '', 3000);
}

function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    setTimeout(() => t.classList.add('hidden'), 3000);
}