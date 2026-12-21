/*
 * C. Lista e të preferuarave
 * Ngarkohet në: templates.html
 */

function initFavorites() {
  const favoritesList = document.querySelector('#favorites-list');
  const favoritesCount = document.querySelector('#favorites-count');
  const emptyMessage = document.querySelector('#favorites-empty');
  const favoriteButtons = document.querySelectorAll('.btn-favorite');
  const storageKey = 'collaborative-whiteboard-favorites-v1';

  if (!favoritesList || !favoritesCount || !emptyMessage) {
    return;
  }

  const cardsById = new Map();
  favoriteButtons.forEach((button) => {
    const card = button.closest('.card');
    if (card && card.dataset.id) {
      cardsById.set(card.dataset.id, card);
    }
  });

  let favorites = [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved)) {
      favorites = saved.filter((id, index) => cardsById.has(id) && saved.indexOf(id) === index);
    }
  } catch (error) {
    favorites = [];
  }

  function saveFavorites() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(favorites));
    } catch (error) {
      // Të preferuarat vazhdojnë të punojnë edhe kur ruajtja lokale s'është e disponueshme.
    }
  }

  function updateCounter() {
    favoritesCount.textContent = favorites.length;
    emptyMessage.hidden = favorites.length > 0;
  }

  function setCardButton(card, isFavorite) {
    const button = card.querySelector('.btn-favorite');
    button.textContent = isFavorite ? 'Remove from favorites' : 'Add to favorites';
    button.classList.toggle('is-favorite', isFavorite);
    button.setAttribute('aria-pressed', isFavorite ? 'true' : 'false');
  }

  function renderFavorite(card) {
    const id = card.dataset.id;
    const title = card.querySelector('.card-title').textContent;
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
    removeButton.addEventListener('click', () => removeFavorite(id));

    const useLink = document.createElement('a');
    useLink.className = 'btn btn-remove btn-use-small';
    useLink.href = 'board.html?template=' + encodeURIComponent(id);
    useLink.textContent = 'Use on board';
    useLink.setAttribute('aria-label', 'Use the ' + title + ' template on the board');

    const actions = document.createElement('div');
    actions.className = 'favorite-actions';
    actions.append(useLink, removeButton);
    item.append(itemTitle, actions);
    favoritesList.append(item);
    setCardButton(card, true);
  }

  function addFavorite(id) {
    const card = cardsById.get(id);
    if (!card || favorites.includes(id)) {
      return;
    }
    favorites.push(id);
    renderFavorite(card);
    updateCounter();
    saveFavorites();
  }

  function removeFavorite(id) {
    const index = favorites.indexOf(id);
    if (index === -1) {
      return;
    }
    favorites.splice(index, 1);
    const item = favoritesList.querySelector('[data-id="' + id + '"]');
    if (item) {
      item.remove();
    }
    const card = cardsById.get(id);
    if (card) {
      setCardButton(card, false);
    }
    updateCounter();
    saveFavorites();
  }

  favoriteButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.closest('.card').dataset.id;
      if (favorites.includes(id)) {
        removeFavorite(id);
      } else {
        addFavorite(id);
      }
    });
  });

  favoriteButtons.forEach((button) => {
    const card = button.closest('.card');
    setCardButton(card, favorites.includes(card.dataset.id));
  });

  favorites.forEach((id) => renderFavorite(cardsById.get(id)));
  updateCounter();
}

initFavorites();
