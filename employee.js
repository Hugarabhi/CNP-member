function loadEmployeePanel(panelName) {
    const main = document.getElementById('main-content');
    main.innerHTML = '';
    switch (panelName) {
        case 'attendance': renderEmployeeAttendance(main); break;
        case 'my-tasks': renderEmployeeTasks(main); break;
        case 'leave-form': renderLeaveRequestForm(main); break;
        case 'performance': renderPerformanceSummary(main); break;
        case 'feedback': renderEmployeeFeedback(main); break;
    }
}

function renderEmployeeAttendance(container) {
    container.innerHTML = `
        <h2><i class="fa-solid fa-clock teal-text"></i> Today's Punch Card</h2>
        <div class="glass-card" style="padding:2rem; text-align:center; margin-top:1rem;">
            <div id="clock-status" style="font-size:1.2rem; margin-bottom:1.5rem;"></div>
            <div style="display:flex; gap:1rem; justify-content:center;">
                <button id="clock-in-btn" class="btn-teal btn-full"><i class="fa-solid fa-play"></i> Clock In</button>
                <button id="clock-out-btn" class="btn-outline-danger btn-full"><i class="fa-solid fa-stop"></i> Clock Out</button>
            </div>
            <p id="clock-error" class="error-msg"></p>
        </div>
        <div class="stat-card" style="margin-top:1rem;"><h3>Hours Today</h3><div id="today-hours" class="stat-number">0.0h</div></div>
    `;
    setupClockActions();
}
function setupClockActions() {
    const today = new Date().toISOString().split('T')[0];
    const todayDocId = `${currentUser.uid}_${today}`;
    const ref = db.collection('attendance').doc(todayDocId);
    ref.get().then(doc => {
        if (doc.exists) {
            const d = doc.data();
            if (d.check_out) {
                document.getElementById('clock-status').innerText = 'You are clocked OUT.';
                document.getElementById('clock-out-btn').disabled = true;
            } else {
                document.getElementById('clock-status').innerText = 'You are clocked IN.';
                document.getElementById('clock-in-btn').disabled = true;
            }
            if (d.total_hours) document.getElementById('today-hours').innerText = d.total_hours.toFixed(1)+'h';
        } else {
            document.getElementById('clock-status').innerText = 'Not clocked in yet.';
            document.getElementById('clock-out-btn').disabled = true;
        }
    });
    document.getElementById('clock-in-btn').addEventListener('click', async () => {
        try {
            await ref.set({ uid: currentUser.uid, date: today, check_in: firebase.firestore.Timestamp.now(), check_out: null, total_hours: 0 }, {merge:true});
            document.getElementById('clock-in-btn').disabled = true;
            document.getElementById('clock-out-btn').disabled = false;
        } catch(e) { document.getElementById('clock-error').innerText = e.message; }
    });
    document.getElementById('clock-out-btn').addEventListener('click', async () => {
        try {
            const doc = await ref.get();
            const checkIn = doc.data().check_in;
            const now = firebase.firestore.Timestamp.now();
            const hours = (now.seconds - checkIn.seconds)/3600;
            await ref.update({ check_out: now, total_hours: hours });
            document.getElementById('clock-out-btn').disabled = true;
            document.getElementById('today-hours').innerText = hours.toFixed(1)+'h';
        } catch(e) { document.getElementById('clock-error').innerText = e.message; }
    });
}

function renderEmployeeTasks(container) {
    container.innerHTML = `<h2><i class="fa-solid fa-bars-progress teal-text"></i> My Tasks</h2><div id="my-tasks-list"></div>`;
    db.collection('tasks').where('assigned_to','==',currentUser.uid).onSnapshot(snap => {
        const list = document.getElementById('my-tasks-list');
        if (snap.empty) return list.innerHTML = '<p>No tasks assigned.</p>';
        let html = '';
        snap.forEach(doc => {
            const t = doc.data();
            html += `
            <div class="glass-card" style="padding:1.2rem; margin-bottom:1rem;">
                <h3>${t.title} <span class="badge">${t.status}</span></h3>
                <p>${t.description||''}</p>
                <div>Target: ${t.target_metric} | Achieved: <input type="text" id="achieved-${doc.id}" value="${t.achieved_metric||''}" style="width:60px; background:rgba(255,255,255,0.1);border:none;color:white;padding:4px;"></div>
                <button onclick="updateTask('${doc.id}')" class="btn-teal">Save</button>
                <button onclick="completeTask('${doc.id}')" class="btn-gold">Mark Completed</button>
            </div>`;
        });
        list.innerHTML = html;
    });
}
async function updateTask(taskId) {
    const val = document.getElementById(`achieved-${taskId}`).value;
    await db.collection('tasks').doc(taskId).update({ achieved_metric: val });
}
async function completeTask(taskId) {
    await db.collection('tasks').doc(taskId).update({ status: 'Completed' });
}

function renderLeaveRequestForm(container) {
    container.innerHTML = `
        <h2><i class="fa-solid fa-umbrella-beach teal-text"></i> Leave Request</h2>
        <form id="leave-form" class="glass-card" style="padding:1.5rem;">
            <div class="form-row"><input type="date" id="leave-start" required> <input type="date" id="leave-end" required></div>
            <div class="form-row"><textarea id="leave-reason" placeholder="Reason"></textarea></div>
            <button type="submit" class="btn-teal">Submit</button>
        </form>
        <div id="leave-status-msg"></div>
        <h3>My Leave History</h3><div id="leave-history"></div>
    `;
    document.getElementById('leave-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            await db.collection('leaves').add({ uid: currentUser.uid, start_date: document.getElementById('leave-start').value, end_date: document.getElementById('leave-end').value, reason: document.getElementById('leave-reason').value, status: 'Pending' });
            document.getElementById('leave-status-msg').innerHTML = '<span class="teal-text">Submitted.</span>';
        } catch(e) { document.getElementById('leave-status-msg').innerHTML = '<span class="error-msg">Error</span>'; }
    });
    db.collection('leaves').where('uid','==',currentUser.uid).orderBy('start_date','desc').onSnapshot(snap => {
        const hist = document.getElementById('leave-history');
        if (snap.empty) hist.innerHTML = '<p>No history.</p>';
        else {
            let html = '<table class="glass-table"><tr><th>Dates</th><th>Reason</th><th>Status</th></tr>';
            snap.forEach(d => html += `<tr><td>${d.data().start_date} → ${d.data().end_date}</td><td>${d.data().reason}</td><td>${d.data().status}</td></tr>`);
            html += '</table>';
            hist.innerHTML = html;
        }
    });
}

function renderPerformanceSummary(container) {
    container.innerHTML = `<h2><i class="fa-solid fa-chart-pie teal-text"></i> Performance</h2><div id="perf-content"></div>`;
    updatePerformanceCard();
    setInterval(updatePerformanceCard, 60000);
}
async function updatePerformanceCard() {
    const div = document.getElementById('perf-content');
    if (!div) return;
    const now = new Date();
    const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay()+6)%7));
    const mondayStr = monday.toISOString().split('T')[0];
    const attSnap = await db.collection('attendance').where('uid','==',currentUser.uid).where('date','>=',mondayStr).get();
    let hours = 0; attSnap.forEach(d => hours += d.data().total_hours||0);
    const taskSnap = await db.collection('tasks').where('assigned_to','==',currentUser.uid).get();
    let completed = 0; taskSnap.forEach(d => { if (d.data().status==='Completed') completed++; });
    const percent = taskSnap.size ? Math.round((completed/taskSnap.size)*100) : 0;
    const userDoc = await db.collection('users').doc(currentUser.uid).get();
    const comp = userDoc.data().compensation_obj || {};
    const revDoc = await db.collection('settings').doc('revenue').get();
    const totalRev = revDoc.exists ? revDoc.data().total_monthly || 100000 : 100000;
    const payout = calculateMonthlyPayout(comp, comp.achieved_metric||0, totalRev);
    div.innerHTML = `
        <div class="card-grid">
            <div class="stat-card"><h3>Weekly Hours</h3><div class="stat-number">${hours.toFixed(1)}h</div></div>
            <div class="stat-card"><h3>Task Completion</h3><div class="stat-number">${percent}%</div><div class="progress-bar-bg"><div class="progress-fill" style="width:${percent}%"></div></div></div>
            <div class="stat-card"><h3>Est. Month Earnings</h3><div class="stat-number">$${payout.toFixed(2)}</div></div>
        </div>`;
}
function calculateMonthlyPayout(compObj, achieved, totalRev=100000) {
    const { base_salary=0, revenue_share_percent=0, performance_multiplier=0, stipend=0, target_metric=1 } = compObj;
    return base_salary + (revenue_share_percent/100)*totalRev + Math.min(achieved/target_metric,1)*performance_multiplier*base_salary + stipend;
}

function renderEmployeeFeedback(container) {
    container.innerHTML = `
        <h2><i class="fa-solid fa-comment-dots teal-text"></i> Feedback & Support</h2>
        <div class="feedback-box">
            <h3><i class="fa-solid fa-lightbulb gold-text"></i> Suggestion Box</h3>
            <textarea id="suggestion-text" placeholder="Share an idea..."></textarea>
            <button id="send-suggestion" class="btn-teal">Send Suggestion</button>
        </div>
        <div class="feedback-box">
            <h3><i class="fa-solid fa-triangle-exclamation" style="color:var(--danger);"></i> Complaint Box</h3>
            <select id="complaint-type"><option value="urgent">Urgent</option><option value="private">Private</option></select>
            <textarea id="complaint-text" placeholder="Describe your issue..."></textarea>
            <button id="send-complaint" class="btn-outline-danger">Submit Complaint</button>
        </div>
        <div id="feedback-status"></div>
    `;
    document.getElementById('send-suggestion').onclick = () => submitFeedback('suggestion');
    document.getElementById('send-complaint').onclick = () => submitFeedback('complaint');
}
async function submitFeedback(type) {
    const text = type==='suggestion' ? document.getElementById('suggestion-text').value.trim() : document.getElementById('complaint-text').value.trim();
    const priority = type==='complaint' ? document.getElementById('complaint-type').value : 'normal';
    if (!text) return alert('Please write something.');
    await db.collection('feedback').add({ uid: currentUser.uid, type, priority, text, status:'open', created_at: firebase.firestore.Timestamp.now(), reply:'', resolved_at:null });
    document.getElementById('feedback-status').innerHTML = '<span class="teal-text">Submitted.</span>';
}