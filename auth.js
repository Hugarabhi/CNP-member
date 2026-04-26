// ========== ROLE HIERARCHY ==========
const ROLE_LEVELS = {
    admin: 5,
    head: 4,
    'team lead': 3,
    developer: 2,
    intern: 1
};

function canAssignTo(assignerRole, targetRole) {
    const assignerLevel = ROLE_LEVELS[assignerRole.toLowerCase()] || 0;
    const targetLevel = ROLE_LEVELS[targetRole.toLowerCase()] || 0;
    if (assignerRole === 'admin') return true;
    return assignerLevel > targetLevel;
}

// ========== GLOBAL STATE ==========
let currentUser = null;
let currentUserRole = null;
let heartbeatInterval = null;

// ========== HEARTBEAT ==========
function startHeartbeat() {
    if (heartbeatInterval) clearInterval(heartbeatInterval);
    heartbeatInterval = setInterval(async () => {
        if (currentUser) {
            try {
                await db.collection('users').doc(currentUser.uid).update({
                    last_active: firebase.firestore.Timestamp.now()
                });
            } catch (e) { console.warn('Heartbeat failed', e); }
        }
    }, 300000);
    if (currentUser) {
        db.collection('users').doc(currentUser.uid).update({
            last_active: firebase.firestore.Timestamp.now()
        }).catch(()=>{});
    }
}

function stopHeartbeat() {
    if (heartbeatInterval) { clearInterval(heartbeatInterval); heartbeatInterval = null; }
}

// ========== NAV LISTENERS ==========
function attachNavListeners() {
    document.querySelectorAll('#admin-nav li[data-panel]').forEach(li => {
        li.addEventListener('click', () => {
            const panel = li.getAttribute('data-panel');
            document.querySelectorAll('#admin-nav li').forEach(l => l.classList.remove('active'));
            li.classList.add('active');
            loadAdminPanel(panel);
        });
    });
    document.querySelectorAll('#employee-nav li[data-panel]').forEach(li => {
        li.addEventListener('click', () => {
            const panel = li.getAttribute('data-panel');
            document.querySelectorAll('#employee-nav li').forEach(l => l.classList.remove('active'));
            li.classList.add('active');
            loadEmployeePanel(panel);
        });
    });
}

// ========== SHOW WELCOME TOAST ==========
function showWelcomeToast(name) {
    const toast = document.getElementById('welcome-toast');
    document.getElementById('toast-name').innerText = name;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// ========== INIT APP ==========
function initApp() {
    document.getElementById('app-container').style.display = 'none';
    document.getElementById('login-container').style.display = 'flex';

    auth.onAuthStateChanged(async (user) => {
        const loginContainer = document.getElementById('login-container');
        const appContainer = document.getElementById('app-container');

        if (user) {
            currentUser = user;
            try {
                const userDoc = await db.collection('users').doc(user.uid).get();
                if (!userDoc.exists) throw new Error("User profile not found. Contact admin.");
                currentUserRole = userDoc.data().role;
                const userName = userDoc.data().name;
                document.getElementById('user-display-name').innerText = `${userName} (${currentUserRole})`;

                loginContainer.style.display = 'none';
                appContainer.style.display = 'flex';

                if (currentUserRole === 'admin') {
                    document.getElementById('admin-nav').style.display = 'block';
                    document.getElementById('employee-nav').style.display = 'none';
                    loadAdminPanel('manage-employees');
                } else {
                    document.getElementById('admin-nav').style.display = 'none';
                    document.getElementById('employee-nav').style.display = 'block';
                    loadEmployeePanel('attendance');
                    startHeartbeat();
                }

                attachNavListeners();
                showWelcomeToast(userName);
            } catch (err) {
                console.error(err);
                alert(err.message);
                await auth.signOut();
                location.reload();
            }
        } else {
            currentUser = null;
            currentUserRole = null;
            stopHeartbeat();
            loginContainer.style.display = 'flex';
            appContainer.style.display = 'none';
        }
    });

    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value.trim();
        const errorDiv = document.getElementById('login-error');
        errorDiv.textContent = '';
        try {
            await auth.signInWithEmailAndPassword(email, password);
        } catch (err) {
            errorDiv.textContent = err.message;
        }
    });

    document.getElementById('logout-btn').addEventListener('click', async () => {
        stopHeartbeat();
        await auth.signOut();
    });
}

// ========== ADMIN CREATE USER ==========
async function adminCreateUser(email, password, name, role, department, position, reportsTo, adminPassword) {
    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const uid = userCredential.user.uid;

        const roleLevel = ROLE_LEVELS[role.toLowerCase()] || 1;
        await db.collection('users').doc(uid).set({
            uid,
            email,
            name,
            role,
            role_level: roleLevel,
            department,
            position,
            reports_to: reportsTo || null,
            compensation_obj: {
                base_salary: 0,
                revenue_share_percent: 0,
                performance_multiplier: 0,
                stipend: 0,
                target_metric: 100,
                achieved_metric: 0
            },
            last_active: null
        });

        await auth.signOut();

        if (adminPassword && adminPassword.trim().length > 0) {
            await auth.signInWithEmailAndPassword(currentUser.email, adminPassword.trim());
        } else {
            await auth.signOut();
        }
        return true;
    } catch (err) {
        throw err;
    }
}