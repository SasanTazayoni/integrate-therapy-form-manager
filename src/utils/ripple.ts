export const initializeRippleEffect = (button: HTMLButtonElement): void => {
  function createRipple(event: MouseEvent): void {
    if (button.disabled) return;

    if (event.target === button) {
      const target = event.target as HTMLButtonElement;

      const rect = target.getBoundingClientRect();
      const clickX = event.clientX - rect.left;
      const clickY = event.clientY - rect.top;

      const rippleElement = document.createElement("span") as HTMLSpanElement;
      rippleElement.style.left = `${clickX}px`;
      rippleElement.style.top = `${clickY}px`;
      button.appendChild(rippleElement);

      setTimeout(() => {
        rippleElement.remove();
      }, 600);
    }
  }

  button.addEventListener("mouseover", createRipple);
};
