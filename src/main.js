
import './style.css';

import {
  createDashboard,
  setupDashboardNavigation,
  setupProfileCustomization,
  setupDashboardSettings,
  setupAccessibility
} from './dashboard.js';

/* =====================================
   LOGIN AND REGISTER PAGE
===================================== */

function showAuthPage() {
  document.querySelector('#app').innerHTML = `
    <header class="navbar">
      <a href="/" class="logo">
        <img src="/reachnid-logo.png" alt="REACHNID Logo">
      </a>

      <div class="theme-controls">
        <button class="theme-btn" id="lightMode" type="button">☀ Light Mode</button>
        <button class="theme-btn" id="darkMode" type="button">☾ Dark Mode</button>
      </div>
    </header>

    <main>
      <section class="auth-layout">

        <!-- LOGIN CARD -->
        <div class="auth-card login-card">
          <div class="card-heading">
            <h1>Welcome Back</h1>
            <p>Sign in to continue your gaming journey.</p>
          </div>

          <form id="loginForm">
            <div class="form-group">
              <label for="loginUsername">Username</label>
              <input
                type="text"
                id="loginUsername"
                placeholder="Enter your username"
                autocomplete="username"
                required
              >
            </div>

            <div class="form-group">
              <label for="loginPassword">Password</label>
              <input
                type="password"
                id="loginPassword"
                placeholder="Enter your password"
                autocomplete="current-password"
                required
              >
            </div>

            <div class="form-options">
              <label>
                <input type="checkbox" id="rememberMe">
                Remember me
              </label>

              <a href="#" id="forgotPassword">Forgot password?</a>
            </div>

            <button type="submit" class="submit-btn">SIGN IN</button>
          </form>

          <div class="card-footer">
            Don't have an account? Create one using the Register form.
          </div>
        </div>

        <!-- ARCADE MACHINE -->
        <div class="arcade-section">
          <div class="arcade-glow"></div>

          <div class="arcade-machine">
            <div class="arcade-top">REACHNID</div>

            <div class="arcade-screen-frame">
              <div class="arcade-screen">
                <div class="screen-logo">REACH<span>NID</span></div>
                <div class="screen-text">PRESS START</div>
                <div class="screen-coin">★ ★ ★</div>
              </div>
            </div>

            <div class="arcade-controls">
              <div class="joystick"><span></span></div>

              <div class="arcade-buttons">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>

            <div class="arcade-bottom">
              <div class="arcade-slot"></div>
            </div>
          </div>
        </div>

        <!-- REGISTER CARD -->
        <div class="auth-card register-card">
          <div class="card-heading">
            <h1>Create Account</h1>
            <p>Join the REACHNID gaming community.</p>
          </div>

          <form id="registerForm">
            <div class="form-group">
              <label for="registerUsername">Username</label>
              <input
                type="text"
                id="registerUsername"
                placeholder="Choose a username"
                autocomplete="username"
                required
              >
            </div>

            <div class="form-group">
              <label for="registerEmail">Email Address</label>
              <input
                type="email"
                id="registerEmail"
                placeholder="Enter your email"
                autocomplete="email"
                required
              >
            </div>

            <div class="form-group">
              <label for="registerPassword">Password</label>
              <input
                type="password"
                id="registerPassword"
                placeholder="Create a password"
                minlength="6"
                autocomplete="new-password"
                required
              >
            </div>

            <div class="form-group">
              <label for="confirmPassword">Confirm Password</label>
              <input
                type="password"
                id="confirmPassword"
                placeholder="Confirm your password"
                minlength="6"
                autocomplete="new-password"
                required
              >
            </div>

            <button type="submit" class="submit-btn">CREATE ACCOUNT</button>
          </form>

          <div class="card-footer">
            By registering, you agree to join the REACHNID community.
          </div>
        </div>

      </section>

      <!-- GAMING FEATURES -->
      <section class="features-section">
        <h2>GAME. CONNECT. COMPETE.</h2>

        <p class="features-description">
          Everything you need to be part of the gaming community.
        </p>

        <div class="features-container">

          <div class="feature-item">
            <div class="feature-icon">🎮</div>
            <h3>GAMES</h3>
            <p>Discover games and find your next challenge.</p>
          </div>

          <div class="feature-item">
            <div class="feature-icon">🌎</div>
            <h3>CONNECT</h3>
            <p>Meet players and connect with the community.</p>
          </div>

          <div class="feature-item">
            <div class="feature-icon">🏆</div>
            <h3>LEADERBOARD</h3>
            <p>Compete, climb the rankings and earn your place.</p>
          </div>

        </div>
      </section>
    </main>
  `;

  setupThemeButtons();
  setupRegistration();
  setupLogin();
}

/* =====================================
   THEME BUTTONS
===================================== */

function applyTheme(theme) {
  document.body.classList.toggle('dark-mode', theme === 'dark');

  localStorage.setItem('reachnidTheme', theme);

  const lightButton = document.querySelector('#lightMode');
  const darkButton = document.querySelector('#darkMode');

  if (lightButton && darkButton) {
    lightButton.classList.toggle('active', theme === 'light');
    darkButton.classList.toggle('active', theme === 'dark');
  }
}

function setupThemeButtons() {
  applyTheme(localStorage.getItem('reachnidTheme') || 'light');

  document.querySelector('#lightMode').addEventListener('click', () => {
    applyTheme('light');
  });

  document.querySelector('#darkMode').addEventListener('click', () => {
    applyTheme('dark');
  });
}

/* =====================================
   REGISTRATION
===================================== */

function setupRegistration() {
  const registerForm = document.querySelector('#registerForm');

  registerForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const username = document.querySelector('#registerUsername').value.trim();
    const email = document.querySelector('#registerEmail').value.trim().toLowerCase();
    const password = document.querySelector('#registerPassword').value;
    const confirmPassword = document.querySelector('#confirmPassword').value;

    if (!username) {
      alert('Please enter a username.');
      return;
    }

    if (password !== confirmPassword) {
      alert('Your passwords do not match.');
      return;
    }

    if (password.length < 6) {
      alert('Your password must be at least 6 characters long.');
      return;
    }

    const users = JSON.parse(
      localStorage.getItem('reachnidUsers') || '[]'
    );

    // Prevent duplicate usernames
    const usernameExists = users.some(
      (user) => user.username?.toLowerCase() === username.toLowerCase()
    );

    if (usernameExists) {
      alert('This username is already taken. Please choose another.');
      return;
    }

    // Prevent duplicate email addresses
    const emailExists = users.some(
      (user) => user.email?.toLowerCase() === email
    );

    if (emailExists) {
      alert('An account with this email already exists.');
      return;
    }

    // Save the new account
    users.push({
      username,
      email,
      password
    });

    localStorage.setItem(
      'reachnidUsers',
      JSON.stringify(users)
    );

    alert('Your REACHNID account has been created successfully!');

    registerForm.reset();
  });
}

/* =====================================
   SIGN IN
===================================== */

function setupLogin() {
  const loginForm = document.querySelector('#loginForm');

  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const username = document.querySelector('#loginUsername').value.trim();
    const password = document.querySelector('#loginPassword').value;

    if (!username || !password) {
      alert('Please enter your username and password.');
      return;
    }

    const users = JSON.parse(
      localStorage.getItem('reachnidUsers') || '[]'
    );

    // Find account using username and password
    const matchingUser = users.find(
      (user) =>
        user.username?.toLowerCase() === username.toLowerCase() &&
        user.password === password
    );

    if (!matchingUser) {
      alert('Incorrect username or password. Please try again.');
      return;
    }

    // Save the currently logged-in user
    localStorage.setItem(
      'reachnidCurrentUser',
      matchingUser.email
    );

    // Open dashboard
    showDashboard(matchingUser);
  });

  document.querySelector('#forgotPassword').addEventListener('click', (event) => {
    event.preventDefault();

    alert('Password recovery will be added in a future update.');
  });
}

/* =====================================
   SHOW DASHBOARD
===================================== */

function showDashboard(user) {
  document.querySelector('#app').innerHTML = createDashboard(user);

  setupDashboardNavigation();
  setupProfileCustomization(user);
  setupDashboardSettings(user);
  setupAccessibility(user);
  setupSignOut();
}

/* =====================================
   SIGN OUT
===================================== */

function setupSignOut() {
  const signOutButton = document.querySelector('#signOutButton');

  signOutButton.addEventListener('click', () => {
    localStorage.removeItem('reachnidCurrentUser');

    document.body.classList.remove(
      'high-contrast',
      'reduce-motion',
      'dyslexia-font',
      'text-large',
      'text-extra-large'
    );

    showAuthPage();
  });
}

/* =====================================
   START APPLICATION
===================================== */

const currentEmail = localStorage.getItem('reachnidCurrentUser');

const savedUsers = JSON.parse(
  localStorage.getItem('reachnidUsers') || '[]'
);

const currentUser = savedUsers.find(
  (user) => user.email === currentEmail
);

if (currentUser) {
  showDashboard(currentUser);
} else {
  localStorage.removeItem('reachnidCurrentUser');
  showAuthPage();
}
