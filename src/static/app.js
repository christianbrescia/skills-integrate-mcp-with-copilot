document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const adminLoginBtn = document.getElementById("admin-login-btn");
  const adminLogoutBtn = document.getElementById("admin-logout-btn");
  const adminModal = document.getElementById("admin-modal");
  const adminLoginForm = document.getElementById("admin-login-form");
  const adminModalMessage = document.getElementById("admin-modal-message");
  const adminStatus = document.getElementById("admin-status");
  const adminNote = document.getElementById("admin-note");
  const adminCancelBtn = document.getElementById("admin-cancel-btn");
  const signupButton = signupForm.querySelector("button[type='submit']");

  function getStoredToken() {
    return localStorage.getItem("teacherToken");
  }

  function setAdminState(isAdmin, username = "") {
    const canManage = Boolean(isAdmin);

    adminLoginBtn.classList.toggle("hidden", canManage);
    adminLogoutBtn.classList.toggle("hidden", !canManage);
    signupForm.classList.toggle("admin-disabled", !canManage);
    signupButton.disabled = !canManage;

    if (canManage) {
      adminStatus.textContent = `Teacher mode active for ${username}.`;
      adminNote.textContent = "Admin mode is active. You can register or remove students from activities.";
    } else {
      adminStatus.textContent = "Teacher login required to manage signups.";
      adminNote.textContent = "Log in as a teacher to register or remove students from activities.";
    }
  }

  function showMessage(element, text, type = "error") {
    element.textContent = text;
    element.className = type;
    element.classList.remove("hidden");
  }

  function hideMessage(element) {
    element.classList.add("hidden");
  }

  function authHeaders() {
    const token = getStoredToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      activitiesList.innerHTML = "";
      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";
        const spotsLeft = details.max_participants - details.participants.length;
        const canManage = signupButton.disabled === false;

        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
                <h5>Participants:</h5>
                <ul class="participants-list">
                  ${details.participants
                    .map(
                      (email) =>
                        `<li><span class="participant-email">${email}</span>${
                          canManage
                            ? `<button class="delete-btn" data-activity="${name}" data-email="${email}">❌</button>`
                            : ""
                        }</li>`
                    )
                    .join("")}
                </ul>
              </div>`
            : "<p><em>No participants yet</em></p>";

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">${participantsHTML}</div>
        `;

        activitiesList.appendChild(activityCard);

        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      document.querySelectorAll(".delete-btn").forEach((button) => {
        button.addEventListener("click", handleUnregister);
      });
    } catch (error) {
      activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  async function handleUnregister(event) {
    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders(),
          },
        }
      );

      const result = await response.json();
      if (response.ok) {
        showMessage(messageDiv, result.message, "success");
        fetchActivities();
      } else {
        showMessage(messageDiv, result.detail || "An error occurred", "error");
      }

      setTimeout(() => hideMessage(messageDiv), 5000);
    } catch (error) {
      showMessage(messageDiv, "Failed to unregister. Please try again.", "error");
      console.error("Error unregistering:", error);
    }
  }

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!getStoredToken()) {
      showMessage(messageDiv, "Teacher login is required to manage participants.", "error");
      return;
    }

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders(),
          },
        }
      );

      const result = await response.json();
      if (response.ok) {
        showMessage(messageDiv, result.message, "success");
        signupForm.reset();
        fetchActivities();
      } else {
        showMessage(messageDiv, result.detail || "An error occurred", "error");
      }

      setTimeout(() => hideMessage(messageDiv), 5000);
    } catch (error) {
      showMessage(messageDiv, "Failed to sign up. Please try again.", "error");
      console.error("Error signing up:", error);
    }
  });

  adminLoginBtn.addEventListener("click", () => {
    adminModal.classList.remove("hidden");
    adminModal.setAttribute("aria-hidden", "false");
  });

  adminCancelBtn.addEventListener("click", () => {
    adminModal.classList.add("hidden");
    adminModal.setAttribute("aria-hidden", "true");
  });

  adminLoginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideMessage(adminModalMessage);

    const username = document.getElementById("admin-username").value.trim();
    const password = document.getElementById("admin-password").value;

    try {
      const response = await fetch("/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();

      if (response.ok) {
        localStorage.setItem("teacherToken", result.token);
        localStorage.setItem("teacherName", result.username);
        setAdminState(true, result.username);
        adminModal.classList.add("hidden");
        adminModal.setAttribute("aria-hidden", "true");
        adminLoginForm.reset();
        showMessage(messageDiv, result.message, "success");
        fetchActivities();
      } else {
        showMessage(adminModalMessage, result.detail || "Login failed", "error");
      }
    } catch (error) {
      showMessage(adminModalMessage, "Unable to sign in right now.", "error");
      console.error("Error logging in as admin:", error);
    }
  });

  adminLogoutBtn.addEventListener("click", () => {
    localStorage.removeItem("teacherToken");
    localStorage.removeItem("teacherName");
    setAdminState(false);
    fetchActivities();
  });

  const savedTeacher = localStorage.getItem("teacherName");
  setAdminState(Boolean(getStoredToken()), savedTeacher || "");
  fetchActivities();
});
