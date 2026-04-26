function loadAdminPanel(panelName) {
    const main = document.getElementById('main-content');
    main.innerHTML = ''; // clear
    switch (panelName) {
        case 'manage-employees': renderManageEmployees(main); break;
        case 'visual-board': renderVisualBoard(main); break;
        case 'assign-tasks': renderAssignTasks(main); break;
        case 'leave-approvals': renderLeaveApprovals(main); break;
        case 'inbox': renderInbox(main); break;
        default: main.innerHTML = '<p>Panel not found.</p>';
    }
}

// --- MANAGE EMPLOYEES ---
function renderManageEmployees(container) {
    container.innerHTML = `
        <h2><i class="fa-solid fa-user-plus teal-text"></i> Manage Team</h2>
        <div id="add-employee-form" class="glass-card" style="padding:1.5rem; margin-bottom:2rem;">
            <h3>Add New Member</h3>
            <div class="form-row">
                <input type="text" id="new-name" placeholder="Full Name" required>
                <input type="email" id="new-email" placeholder="Email" required>
            </div>
            <div class="form-row">
                <input type="password" id="new-password" placeholder="Temporary Password" required>
                <select id="new-role">
                    <option value="intern">Intern</option>
                    <option value="developer">Developer</option>
                    <option value="team lead" selected>Team Lead</option>
                    <option value="head">Head</option>
                </select>
            </div>
            <div class="form-row">
                <input type="text" id="new-department" placeholder="Department">
                <input type="text" id="new-position" placeholder="Position">
            </div>
            <div class="form-row">
                <select id="new-reports-to"><option value="">Select Manager (optional)</option></select>
            </div>
            <div class="form-row" style="align-items:center;">
                <label style="color:var(--text-secondary);">Your Admin Password:</label>
                <input type="password" id="admin-password" placeholder="Confirm your password" required>
            </div>
            <button id="create-employee-btn" class="btn-teal">Create Employee</button>
            <p id="create-error" class="error-msg"></p>
        </div>
        <div id="employee-list"></div>
    `;

    populateReportsToDropdown();

    document.getElementById('create-employee-btn').addEventListener('click', async () => {
        const email = document.getElementById('new-email').value.trim();
        const password = document.getElementById('new-password').value;
        const name = document.getElementById('new-name').value.trim();
        const role = document.getElementById('new-role').value;
        const department = document.getElementById('new-department').value.trim();
        const position = document.getElementById('new-position').value.trim();
        const reportsTo = document.getElementById('new-reports-to').value;
        const adminPass = document.getElementById('admin-password').value;
        const errorP = document.getElementById('create-error');
        if (!email || !password || !name || !adminPass) {
            errorP.textContent = 'All fields are required.'; return;
        }
        try {
            await adminCreateUser(email, password, name, role, department, position, reportsTo || null, adminPass);
            alert('Employee created.');
            document.querySelectorAll('#add-employee-form input').forEach(i => i.value = '');
            renderEmployeeList();
        } catch (err) { errorP.textContent = err.message; }
    });
    renderEmployeeList();
}

async function renderEmployeeList() {
    const listDiv = document.getElementById('employee-list');
    if (!listDiv) return;
    const snapshot = await db.collection('users').get();
    let html = '<h3>Current Team</h3>';
    snapshot.forEach(doc => {
        const u = doc.data();
        html += `
        <div class="glass-card" style="padding:1rem; margin-bottom:0.5rem;">
            <strong>${u.name}</strong> (${u.role}) – ${u.email}
            <button class="btn-outline-danger" style="float:right;margin-left:1rem;" onclick="deleteEmployee('${doc.id}')">Delete</button>
            <button class="btn-teal" style="float:right;" onclick="editEmployee('${doc.id}')">Edit Compensation</button>
        </div>`;
    });
    listDiv.innerHTML = html;
}

async function deleteEmployee(uid) {
    if (!confirm('Delete this employee? This cannot be undone.')) return;
    await db.collection('users').doc(uid).delete();
    renderEmployeeList();
}

async function editEmployee(uid) {
    const doc = await db.collection('users').doc(uid).get();
    const u = doc.data();
    const comp = u.compensation_obj || {};

    const modalHtml = `
    <div id="edit-modal" class="glass-card" style="position:fixed; top:50%; left:50%; transform:translate(-50%,-50%); padding:2rem; z-index:1000; width:400px; max-width:90vw;">
        <h3>Edit ${u.name}</h3>
        <div class="form-row"><label>Base Salary</label><input type="number" id="edit-base" value="${comp.base_salary||0}"></div>
        <div class="form-row"><label>Revenue Share %</label><input type="number" step="0.1" id="edit-revshare" value="${comp.revenue_share_percent||0}"></div>
        <div class="form-row"><label>Perf. Multiplier</label><input type="number" step="0.01" id="edit-perfmult" value="${comp.performance_multiplier||0}"></div>
        <div class="form-row"><label>Stipend</label><input type="number" id="edit-stipend" value="${comp.stipend||0}"></div>
        <div class="form-row"><label>Target Metric</label><input type="number" id="edit-target" value="${comp.target_metric||100}"></div>
        <button class="btn-teal" onclick="saveEmployeeEdits('${uid}')">Save</button>
        <button class="btn-outline-danger" onclick="document.getElementById('edit-modal').remove()">Cancel</button>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

async function saveEmployeeEdits(uid) {
    const base = parseFloat(document.getElementById('edit-base').value) || 0;
    const revshare = parseFloat(document.getElementById('edit-revshare').value) || 0;
    const perfmult = parseFloat(document.getElementById('edit-perfmult').value) || 0;
    const stipend = parseFloat(document.getElementById('edit-stipend').value) || 0;
    const target = parseFloat(document.getElementById('edit-target').value) || 100;

    await db.collection('users').doc(uid).update({
        'compensation_obj.base_salary': base,
        'compensation_obj.revenue_share_percent': revshare,
        'compensation_obj.performance_multiplier': perfmult,
        'compensation_obj.stipend': stipend,
        'compensation_obj.target_metric': target
    });
    alert('Updated');
    document.getElementById('edit-modal').remove();
    renderEmployeeList();
}

async function populateReportsToDropdown() {
    const select = document.getElementById('new-reports-to');
    if (!select) return;
    const snapshot = await db.collection('users').get();
    snapshot.forEach(doc => {
        const u = doc.data();
        const option = document.createElement('option');
        option.value = doc.id;
        option.textContent = u.name + ' (' + u.role + ')';
        select.appendChild(option);
    });
}

// --- VISUAL BOARD (ORG CHART) ---
function renderVisualBoard(container) {
    container.innerHTML = `
        <h2><i class="fa-solid fa-sitemap teal-text"></i> Organization Tree</h2>
        <div class="tree-container" id="org-tree"></div>
    `;
    buildOrgChart();
}

async function buildOrgChart() {
    const snapshot = await db.collection('users').get();
    const users = [];
    snapshot.forEach(doc => users.push({ id: doc.id, ...doc.data() }));
    const map = new Map(users.map(u => [u.id, u]));
    const root = users.find(u => u.role === 'admin' || u.reports_to === null) || users[0];
    const treeEl = document.getElementById('org-tree');
    treeEl.innerHTML = '';
    renderTreeNode(root, map, treeEl);
}

function renderTreeNode(user, map, parent) {
    const node = document.createElement('div');
    node.className = `tree-node ${user.role.toLowerCase().replace(' ', '-')}`;
    if (user.last_active) {
        const now = firebase.firestore.Timestamp.now().seconds;
        if (now - user.last_active.seconds < 300) {
            node.classList.add('pulsing');
        }
    }
    node.innerHTML = `<strong>${user.name}</strong><br/><small>${user.role}</small>`;
    parent.appendChild(node);
    const children = Array.from(map.values()).filter(u => u.reports_to === user.id);
    if (children.length > 0) {
        const childWrap = document.createElement('div');
        childWrap.className = 'tree-children';
        node.appendChild(childWrap);
        children.forEach(child => renderTreeNode(child, map, childWrap));
    }
}

// --- ASSIGN TASKS ---
function renderAssignTasks(container) {
    container.innerHTML = `
        <h2><i class="fa-solid fa-list-check teal-text"></i> Assign Tasks</h2>
        <div id="assign-form" class="glass-card" style="padding:1.5rem;">
            <div class="form-row"><select id="assign-to-user"><option value="">Choose employee</option></select></div>
            <div class="form-row"><input type="text" id="task-title" placeholder="Task Title"></div>
            <div class="form-row"><textarea id="task-desc" placeholder="Description"></textarea></div>
            <div class="form-row"><input type="text" id="task-metric" placeholder="Target Metric"></div>
            <button id="assign-task-btn" class="btn-teal">Assign</button>
            <p id="assign-error" class="error-msg"></p>
        </div>
    `;
    populateAssignDropdown();

    document.getElementById('assign-task-btn').addEventListener('click', async () => {
        const assignTo = document.getElementById('assign-to-user').value;
        const title = document.getElementById('task-title').value.trim();
        const desc = document.getElementById('task-desc').value.trim();
        const metric = parseFloat(document.getElementById('task-metric').value) || 100;
        const errorP = document.getElementById('assign-error');
        if (!title || !assignTo) {
            errorP.textContent = 'Missing required fields.'; return;
        }
        try {
            await db.collection('tasks').add({
                assigned_to: assignTo,
                assigned_by: currentUser.uid,
                title,
                description: desc,
                target_metric: metric,
                achieved_metric: '',
                status: 'Pending',
                created_at: firebase.firestore.Timestamp.now()
            });
            alert('Task assigned.');
        } catch (err) { errorP.textContent = err.message; }
    });
}

async function populateAssignDropdown() {
    const select = document.getElementById('assign-to-user');
    if (!select) return;
    const snapshot = await db.collection('users').get();
    select.innerHTML = '<option value="">Choose employee</option>';
    snapshot.forEach(doc => {
        const user = doc.data();
        if (currentUserRole !== 'admin' && !canAssignTo(currentUserRole, user.role)) return;
        const option = document.createElement('option');
        option.value = doc.id;
        option.textContent = user.name + ' (' + user.role + ')';
        select.appendChild(option);
    });
}

// --- LEAVE APPROVALS ---
function renderLeaveApprovals(container) {
    container.innerHTML = `<h2><i class="fa-solid fa-calendar-check teal-text"></i> Leave Requests</h2><div id="leave-approvals-list"></div>`;
    db.collection('leaves').where('status', '==', 'Pending').onSnapshot(snap => {
        const list = document.getElementById('leave-approvals-list');
        if (snap.empty) return list.innerHTML = '<p>No pending requests.</p>';
        let html = '';
        snap.forEach(doc => {
            const req = doc.data();
            html += `
            <div class="glass-card" style="padding:1rem; margin-bottom:1rem;">
                <strong>User:</strong> <span id="leave-user-${doc.id}"></span><br/>
                ${req.start_date} → ${req.end_date}<br/>Reason: ${req.reason}<br/>
                <button class="btn-teal" onclick="approveLeave('${doc.id}')">Approve</button>
                <button class="btn-outline-danger" onclick="rejectLeave('${doc.id}')">Reject</button>
            </div>`;
            db.collection('users').doc(req.uid).get().then(u => {
                const span = document.getElementById(`leave-user-${doc.id}`);
                if (span) span.innerText = u.data().name;
            });
        });
        list.innerHTML = html;
    });
}
async function approveLeave(id) { await db.collection('leaves').doc(id).update({ status: 'Approved' }); }
async function rejectLeave(id) { await db.collection('leaves').doc(id).update({ status: 'Rejected' }); }

// --- INBOX ---
function renderInbox(container) {
    container.innerHTML = `<h2><i class="fa-solid fa-inbox gold-text"></i> Feedback Inbox</h2><div id="inbox-list"></div>`;
    loadInbox();
}
function loadInbox() {
    db.collection('feedback').where('status', 'in', ['open','replied']).orderBy('created_at','desc').onSnapshot(snap => {
        const list = document.getElementById('inbox-list');
        if (snap.empty) return list.innerHTML = '<p>No open feedback.</p>';
        let html = '';
        snap.forEach(doc => {
            const f = doc.data();
            html += `
            <div class="glass-card" style="padding:1rem; margin-bottom:1rem;">
                <strong>${f.type.toUpperCase()}</strong> (${f.priority})<br/>
                <small>From: <span id="fb-user-${doc.id}"></span> | ${f.created_at.toDate().toLocaleString()}</small>
                <p>${f.text}</p>
                <div class="form-row">
                    <input type="text" id="reply-${doc.id}" placeholder="Type a reply">
                    <button class="btn-teal" onclick="replyToFeedback('${doc.id}')">Reply</button>
                    <button class="btn-gold" onclick="resolveFeedback('${doc.id}')">Mark Resolved</button>
                </div>
                ${f.reply ? '<p class="teal-text">Reply: ' + f.reply + '</p>' : ''}
            </div>`;
            db.collection('users').doc(f.uid).get().then(u => {
                const span = document.getElementById(`fb-user-${doc.id}`);
                if (span) span.innerText = u.data().name;
            });
        });
        list.innerHTML = html;
    });
}
async function replyToFeedback(fid) {
    const reply = document.getElementById(`reply-${fid}`).value.trim();
    if (!reply) return;
    await db.collection('feedback').doc(fid).update({ reply, status: 'replied' });
}
async function resolveFeedback(fid) {
    await db.collection('feedback').doc(fid).update({ status: 'resolved', resolved_at: firebase.firestore.Timestamp.now() });
}