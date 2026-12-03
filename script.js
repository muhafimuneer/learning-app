const greetingEl = document.getElementById("greeting");
const nameInput = document.getElementById("nameInput");
const greetBtn = document.getElementById("greetBtn");
const outputEl = document.getElementById("output");

function updateGreeting() {
  const value = nameInput.value.trim();
  if (!value) {
    outputEl.textContent = "Please enter a name or message first.";
    return;
  }
  greetingEl.textContent = `Hello, ${value}!`;
  outputEl.textContent = `Updated greeting at ${new Date().toLocaleTimeString()}`;
  nameInput.value = "";
}

greetBtn.addEventListener("click", updateGreeting);
nameInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    updateGreeting();
  }
});
