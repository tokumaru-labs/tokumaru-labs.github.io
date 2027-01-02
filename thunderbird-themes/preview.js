// Without dialog support the ordinary PNG links still open the full screenshot.
(() => {
  const dialog = document.querySelector("dialog");
  if (!dialog?.showModal) return;

  const themes = [...document.querySelectorAll(".theme")];
  const image = dialog.querySelector("img");
  const switcher = dialog.querySelector(".switcher");
  const buttons = themes.map((theme, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = theme.querySelector("h2").textContent;
    button.addEventListener("click", () => select(i));
    switcher.append(button);

    for (const link of theme.querySelectorAll(".preview, .enlarge")) {
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        select(i);
        dialog.showModal();
        buttons[i].focus();
      });
    }
    return button;
  });

  function select(index) {
    const source = themes[index].querySelector(".preview img");
    image.src = source.src;
    image.alt = source.alt;
    for (const link of dialog.querySelectorAll("a")) link.href = source.src;
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
  }

  switcher.addEventListener("keydown", event => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (buttons.indexOf(event.target) + step + buttons.length) % buttons.length;
    select(next);
    buttons[next].focus();
  });
})();
