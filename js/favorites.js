/*
 * C. Lista e të preferuarave
 * Ngarkohet në: templates.html
 */

function initFavorites() {
  const favoritesList = document.querySelector('#favorites-list');
  const favoritesCount = document.querySelector('#favorites-count');
  const emptyMessage = document.querySelector('#favorites-empty');
  const favoriteButtons = document.querySelectorAll('.btn-favorite');

  if (!favoritesList || !favoritesCount || !emptyMessage) {
    return;
  }

  // Id-të e shablloneve të preferuara, p.sh. ['kanban', 'flowchart'].
  const favorites = [];

  // Përditëson numëruesin dhe mesazhin për listën bosh.
  function updateCounter() {
    favoritesCount.textContent = favorites.length;
    emptyMessage.hidden = favorites.length > 0;
  }

  // Ndryshon tekstin dhe pamjen e butonit në kartelë.
  function setCardButton(card, isFavorite) {
    const button = card.querySelector('.btn-favorite');
    button.textContent = isFavorite ? 'Remove from favorites' : 'Add to favorites';
    button.classList.toggle('is-favorite', isFavorite);
  }

  function addFavorite(card) {
    const id = card.dataset.id;
    const title = card.querySelector('.card-title').textContent;

    // Pa dyfishime: i njëjti shabllon shtohet vetëm një herë.
    if (favorites.includes(id)) {
      return;
    }
    favorites.push(id);

    // Krijojmë <li> me titullin dhe butonin "Remove".
    const item = document.createElement('li');
    item.className = 'favorite-item';
    item.dataset.id = id;

    const itemTitle = document.createElement('span');
    itemTitle.className = 'favorite-title';
    itemTitle.textContent = title;

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'btn btn-remove';
    removeButton.textContent = 'Remove';
    removeButton.setAttribute('aria-label', 'Remove ' + title + ' from favorites');
    removeButton.addEventListener('click', () => removeFavorite(card));

    // Lidhja e hap shabllonin direkt në tabelën për vizatim.
    const useLink = document.createElement('a');
    useLink.className = 'btn btn-remove btn-use-small';
    useLink.href = 'board.html?template=' + id;
    useLink.textContent = 'Use on board';
    useLink.setAttribute('aria-label', 'Use the ' + title + ' template on the board');

    const actions = document.createElement('div');
    actions.className = 'favorite-actions';
    actions.append(useLink, removeButton);

    item.append(itemTitle, actions);
    favoritesList.append(item);

    setCardButton(card, true);
    updateCounter();
  }

  function removeFavorite(card) {
    const id = card.dataset.id;
    const index = favorites.indexOf(id);

    if (index === -1) {
      return;
    }
    favorites.splice(index, 1);

    const item = favoritesList.querySelector('[data-id="' + id + '"]');
    item.remove();

    setCardButton(card, false);
    updateCounter();
  }

  // I njëjti buton shton ose heq, sipas gjendjes së shabllonit.
  favoriteButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const card = button.closest('.card');

      if (favorites.includes(card.dataset.id)) {
        removeFavorite(card);
      } else {
        addFavorite(card);
      }
    });
  });

  updateCounter();
}

initFavorites();
