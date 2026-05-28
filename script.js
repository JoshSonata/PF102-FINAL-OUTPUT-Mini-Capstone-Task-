let tasks = [];
let taskIdCounter = 1;
let currentFilter = "all";
let currentCategory = "all";
let searchQuery = "";
let debounceTimer = null;
let isDarkMode = false;

document.addEventListener("DOMContentLoaded", function () {
  setupEventListeners();
  renderTasks();
  updateCounter();
});

function setupEventListeners() {
  // Form submit - preventDefault (Tier 1 #7)
  document.getElementById("task-form").addEventListener("submit", function (event) {
    event.preventDefault();
    handleAddTask();
  });

  let filterButtons = document.querySelectorAll(".filter-btn");
  for (let i = 0; i < filterButtons.length; i++) {
    filterButtons[i].addEventListener("click", function (event) {
      currentFilter = event.target.getAttribute("data-filter");
      updateActiveFilterButton(event.target);
      renderTasks();
    });
  }

  document.getElementById("category-filter").addEventListener("change", function (event) {
    currentCategory = event.target.value;
    renderTasks();
  });

  document.getElementById("search-input").addEventListener("input", function (event) {
    let inputValue = event.target.value;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () {
      searchQuery = inputValue;
      renderTasks();
    }, 300);
  });

  document.getElementById("fetch-btn").addEventListener("click", function () {
    fetchCategoriesFromAPI();
  });

  document.getElementById("dark-mode-btn").addEventListener("click", function () {
    toggleDarkMode();
  });

  let taskList = document.getElementById("task-list");
  taskList.addEventListener("click", function (event) {
    handleTaskListClick(event);
  });

  taskList.addEventListener("dblclick", function (event) {
    let taskId = parseInt(event.target.getAttribute("data-id"));
    if (!isNaN(taskId)) {
      startEditTask(taskId);
    }
  });
}

function handleAddTask() {
  let taskInput = document.getElementById("task-input");
  let addBtn = document.getElementById("add-btn");
  let title = taskInput.value.trim();

  if (title === "") {
    showNotification("Please enter a task title!", "error");
    return;
  }

  addBtn.textContent = "Adding...";
  addBtn.disabled = true;

  setTimeout(function () {
    tasks.push({
      id: taskIdCounter,
      title: title,
      category: document.getElementById("category-select").value,
      completed: false,
      timerSeconds: 0,
      timerRunning: false,
      timerIntervalId: null,
      isEditing: false
    });
    taskIdCounter = taskIdCounter + 1;
    taskInput.value = "";
    addBtn.textContent = "Add Task";
    addBtn.disabled = false;
    renderTasks();
    updateCounter();
    showNotification("Task added successfully!");
  }, 500);
}

function renderTasks() {
  let taskList = document.getElementById("task-list");
  let emptyMessage = document.getElementById("empty-message");
  let filteredTasks = getFilteredTasks();

  taskList.innerHTML = "";

  if (filteredTasks.length === 0) {
    emptyMessage.classList.remove("hidden");
  } else {
    emptyMessage.classList.add("hidden");
  }

  for (let i = 0; i < filteredTasks.length; i++) {
    taskList.appendChild(buildTaskElement(filteredTasks[i]));
  }
}

function getFilteredTasks() {
  let result = [];
  for (let i = 0; i < tasks.length; i++) {
    let task = tasks[i];
    if (currentFilter === "pending" && task.completed) { continue; }
    if (currentFilter === "completed" && !task.completed) { continue; }
    if (currentCategory !== "all" && task.category !== currentCategory) { continue; }
    if (searchQuery !== "") {
      if (task.title.toLowerCase().indexOf(searchQuery.toLowerCase()) === -1) { continue; }
    }
    result.push(task);
  }
  return result;
}

function buildTaskElement(task) {
  let li = document.createElement("li");
  li.className = "task-item" + (task.completed ? " completed" : "");
  li.setAttribute("data-id", task.id);

  let topRow = document.createElement("div");
  topRow.className = "task-top-row";

  let checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox";
  checkbox.checked = task.completed;
  checkbox.setAttribute("data-action", "toggle");
  checkbox.setAttribute("data-id", task.id);
  topRow.appendChild(checkbox);

  if (task.isEditing) {
    let editInput = document.createElement("input");
    editInput.type = "text";
    editInput.className = "task-edit-input";
    editInput.value = task.title;
    editInput.id = "edit-input-" + task.id;
    editInput.setAttribute("data-id", task.id);
    topRow.appendChild(editInput);
  } else {
    let titleSpan = document.createElement("span");
    titleSpan.className = "task-title";
    titleSpan.textContent = task.title;
    titleSpan.setAttribute("data-action", "toggle");
    titleSpan.setAttribute("data-id", task.id);
    topRow.appendChild(titleSpan);
  }

  let catBadge = document.createElement("span");
  catBadge.className = "category-badge cat-" + task.category;
  catBadge.textContent = task.category;
  topRow.appendChild(catBadge);
  li.appendChild(topRow);

  let actionsRow = document.createElement("div");
  actionsRow.className = "task-actions";

  let deleteBtn = document.createElement("button");
  deleteBtn.className = "btn-delete";
  deleteBtn.textContent = "Delete";
  deleteBtn.setAttribute("data-action", "delete");
  deleteBtn.setAttribute("data-id", task.id);
  actionsRow.appendChild(deleteBtn);

  let editBtn = document.createElement("button");
  editBtn.className = "btn-edit-save";
  editBtn.setAttribute("data-id", task.id);
  editBtn.textContent = task.isEditing ? "Save" : "Edit";
  editBtn.setAttribute("data-action", task.isEditing ? "save" : "edit");
  actionsRow.appendChild(editBtn);

  let timerArea = document.createElement("div");
  timerArea.className = "timer-area";

  let timerInput = document.createElement("input");
  timerInput.type = "number";
  timerInput.className = "timer-input";
  timerInput.placeholder = "sec";
  timerInput.min = "1";
  timerInput.id = "timer-input-" + task.id;
  timerInput.setAttribute("data-id", task.id);
  if (task.timerSeconds > 0) { timerInput.value = task.timerSeconds; }

  let timerDisplay = document.createElement("span");
  timerDisplay.className = "timer-display";
  timerDisplay.id = "timer-display-" + task.id;
  timerDisplay.textContent = formatTime(task.timerSeconds);

  let startPauseBtn = document.createElement("button");
  startPauseBtn.className = task.timerRunning ? "btn-timer running" : "btn-timer";
  startPauseBtn.textContent = task.timerRunning ? "Pause" : "Start";
  startPauseBtn.setAttribute("data-action", task.timerRunning ? "pause-timer" : "start-timer");
  startPauseBtn.setAttribute("data-id", task.id);

  let resetBtn = document.createElement("button");
  resetBtn.className = "btn-timer";
  resetBtn.textContent = "Reset";
  resetBtn.setAttribute("data-action", "reset-timer");
  resetBtn.setAttribute("data-id", task.id);

  timerArea.appendChild(timerInput);
  timerArea.appendChild(timerDisplay);
  timerArea.appendChild(startPauseBtn);
  timerArea.appendChild(resetBtn);
  actionsRow.appendChild(timerArea);
  li.appendChild(actionsRow);

  return li;
}

function handleTaskListClick(event) {
  let action = event.target.getAttribute("data-action");
  let taskId = parseInt(event.target.getAttribute("data-id"));
  if (!action || isNaN(taskId)) { return; }

  if (action === "toggle")       { toggleTask(taskId); }
  else if (action === "delete")  { deleteTask(taskId); }
  else if (action === "edit")    { startEditTask(taskId); }
  else if (action === "save")    { saveEditTask(taskId); }
  else if (action === "start-timer") { startTimer(taskId); }
  else if (action === "pause-timer") { pauseTimer(taskId); }
  else if (action === "reset-timer") { resetTimer(taskId); }
}

function toggleTask(taskId) {
  let task = getTaskById(taskId);
  if (!task) { return; }
  task.completed = !task.completed;
  showNotification(task.completed ? "Task marked complete!" : "Task marked pending.");
  renderTasks();
  updateCounter();
}

function deleteTask(taskId) {
  let newTasks = [];
  for (let i = 0; i < tasks.length; i++) {
    if (tasks[i].id !== taskId) { newTasks.push(tasks[i]); }
  }
  tasks = newTasks;
  renderTasks();
  updateCounter();
  showNotification("Task deleted.", "error");
}

function startEditTask(taskId) {
  let task = getTaskById(taskId);
  if (!task) { return; }
  task.isEditing = true;
  renderTasks();
  let input = document.getElementById("edit-input-" + taskId);
  if (input) { input.focus(); }
}

function saveEditTask(taskId) {
  let input = document.getElementById("edit-input-" + taskId);
  if (!input) { return; }
  let newTitle = input.value.trim();
  if (newTitle === "") { showNotification("Task title cannot be empty!", "error"); return; }
  let task = getTaskById(taskId);
  if (!task) { return; }
  task.title = newTitle;
  task.isEditing = false;
  renderTasks();
  showNotification("Task updated!");
}

function updateCounter() {
  let total = tasks.length;
  let completed = 0;
  for (let i = 0; i < tasks.length; i++) {
    if (tasks[i].completed) { completed = completed + 1; }
  }
  document.getElementById("count-total").textContent = "Total: " + total;
  document.getElementById("count-pending").textContent = "Pending: " + (total - completed);
  document.getElementById("count-completed").textContent = "Completed: " + completed;
}

function updateActiveFilterButton(clickedBtn) {
  let allBtns = document.querySelectorAll(".filter-btn");
  for (let i = 0; i < allBtns.length; i++) { allBtns[i].classList.remove("active"); }
  clickedBtn.classList.add("active");
}

function showNotification(message, type) {
  let box = document.getElementById("notification-box");
  box.textContent = message;
  box.className = "notification" + (type === "error" ? " error" : "");
  box.classList.remove("hidden");
  setTimeout(function () { box.classList.add("hidden"); }, 2500);
}

function showLoadingOverlay() { document.getElementById("loading-overlay").classList.remove("hidden"); }
function hideLoadingOverlay() { document.getElementById("loading-overlay").classList.add("hidden"); }

function startTimer(taskId) {
  let task = getTaskById(taskId);
  if (!task) { return; }
  if (task.timerSeconds <= 0) {
    let inputVal = parseInt(document.getElementById("timer-input-" + taskId).value);
    if (isNaN(inputVal) || inputVal <= 0) {
      showNotification("Enter a number of seconds first!", "error");
      return;
    }
    task.timerSeconds = inputVal;
  }
  task.timerRunning = true;
  task.timerIntervalId = setInterval(function () { tickTimer(taskId); }, 1000);
  renderTasks();
}

function tickTimer(taskId) {
  let task = getTaskById(taskId);
  if (!task) { return; }
  task.timerSeconds = task.timerSeconds - 1;
  let display = document.getElementById("timer-display-" + taskId);
  if (display) { display.textContent = formatTime(task.timerSeconds); }
  if (task.timerSeconds <= 0) {
    clearInterval(task.timerIntervalId);
    task.timerRunning = false;
    task.timerIntervalId = null;
    task.timerSeconds = 0;
    showNotification("Timer finished for: " + task.title + "!");
    renderTasks();
  }
}

function pauseTimer(taskId) {
  let task = getTaskById(taskId);
  if (!task) { return; }
  clearInterval(task.timerIntervalId);
  task.timerRunning = false;
  task.timerIntervalId = null;
  renderTasks();
}

function resetTimer(taskId) {
  let task = getTaskById(taskId);
  if (!task) { return; }
  clearInterval(task.timerIntervalId);
  task.timerRunning = false;
  task.timerIntervalId = null;
  task.timerSeconds = 0;
  renderTasks();
}

function formatTime(seconds) {
  if (seconds <= 0) { return "0:00"; }
  let mins = Math.floor(seconds / 60);
  let secs = seconds % 60;
  return mins + ":" + (secs < 10 ? "0" + secs : "" + secs);
}

function getTaskById(taskId) {
  for (let i = 0; i < tasks.length; i++) {
    if (tasks[i].id === taskId) { return tasks[i]; }
  }
  return null;
}


async function fetchCategoriesFromAPI() {
  let apiStatus = document.getElementById("api-status");
  let fetchBtn = document.getElementById("fetch-btn");
  apiStatus.textContent = "Fetching...";
  fetchBtn.disabled = true;
  showLoadingOverlay();

  try {
    let response = await fetch("https://jsonplaceholder.typicode.com/users");
    if (!response.ok) { throw new Error("Server error: " + response.status); }
    let data = await response.json();
    let names = "";
    for (let i = 0; i < data.length && i < 5; i++) {
      names = names + data[i].name + (i < 4 ? ", " : "");
    }
    apiStatus.textContent = "API users loaded: " + names;
    showNotification("Categories fetched from API!");
  } catch (error) {
    apiStatus.textContent = "Failed to fetch: " + error.message;
    showNotification("API fetch failed: " + error.message, "error");
  } finally {
    hideLoadingOverlay();
    fetchBtn.disabled = false;
  }
}

function toggleDarkMode() {
  isDarkMode = !isDarkMode;
  document.body.classList.toggle("dark-mode", isDarkMode);
  document.getElementById("dark-mode-btn").textContent = isDarkMode ? "Light Mode" : "Dark Mode";
}