/*
 * B. Formulari interaktiv i kontaktit
 * Ngarkohet në: contact.html
 */

function initContactForm() {
  const form = document.querySelector('#contact-form');
  const errorBox = document.querySelector('#form-error');
  const summary = document.querySelector('#form-summary');
  const newMessageButton = document.querySelector('#new-message-button');

  if (!form || !errorBox || !summary || !newMessageButton) {
    return;
  }

  const nameInput = document.querySelector('#full-name');
  const emailInput = document.querySelector('#email');
  const topicSelect = document.querySelector('#topic');
  const teamSizeInput = document.querySelector('#team-size');
  const messageInput = document.querySelector('#message');

  // Shfaq mesazhin e gabimit dhe e çon kursorin te fusha që duhet rregulluar.
  function showError(field, message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    field.setAttribute('aria-invalid', 'true');
    field.focus();
  }

  function clearErrors() {
    errorBox.textContent = '';
    errorBox.hidden = true;
    nameInput.removeAttribute('aria-invalid');
    messageInput.removeAttribute('aria-invalid');
  }

  form.addEventListener('submit', (event) => {
    // Ndalon dërgimin real: formulari është vetëm demonstrim.
    event.preventDefault();
    clearErrors();

    // Shfletuesi i ka kontrolluar tashmë required, formatin e email-it dhe min/max.
    // Këtu shtojmë kontrolle që HTML-ja vetë nuk i bën.
    const name = nameInput.value.trim();
    const message = messageInput.value.trim();

    if (name.length < 3) {
      showError(nameInput, 'Please enter your full name with at least 3 characters (spaces at the start and end do not count).');
      return;
    }

    if (message.length < 10) {
      showError(messageInput, 'Please write a message with at least 10 characters.');
      return;
    }

    // Të dhënat janë në rregull: e plotësojmë përmbledhjen me textContent.
    document.querySelector('#summary-name').textContent = name;
    document.querySelector('#summary-email').textContent = emailInput.value.trim();
    document.querySelector('#summary-topic').textContent = topicSelect.options[topicSelect.selectedIndex].text;
    document.querySelector('#summary-team-size').textContent = teamSizeInput.value;
    document.querySelector('#summary-message').textContent = message;

    form.hidden = true;
    summary.hidden = false;
    summary.focus();
  });

  newMessageButton.addEventListener('click', () => {
    form.reset();
    clearErrors();
    summary.hidden = true;
    form.hidden = false;
    nameInput.focus();
  });
}

initContactForm();
