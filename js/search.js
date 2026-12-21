/*
 * A. Kërkimi i shablloneve sipas titullit
 * Ngarkohet në: templates.html
 */

function initSearch() {
  const searchInput = document.querySelector('#search-input');
  const showAllButton = document.querySelector('#show-all-button');
  const noResults = document.querySelector('#no-results');
  const cards = document.querySelectorAll('.card');

  // Nëse mungon ndonjë element i kërkimit, nuk bëjmë asgjë.
  if (!searchInput || !showAllButton || !noResults) {
    return;
  }

  function filterCards() {
    // Teksti i kërkimit pa hapësira në fillim e në fund, me shkronja të vogla.
    const searchText = searchInput.value.trim().toLowerCase();
    let visibleCards = 0;

    cards.forEach((card) => {
      const title = card.querySelector('.card-title').textContent.toLowerCase();
      const isMatch = title.includes(searchText);

      // Kartela fshihet kur titulli i saj nuk e përmban tekstin e kërkuar.
      card.hidden = !isMatch;

      if (isMatch) {
        visibleCards = visibleCards + 1;
      }
    });

    // Mesazhi "nuk ka rezultate" shfaqet vetëm kur nuk mbetet asnjë kartelë.
    noResults.hidden = visibleCards > 0;
  }

  function showAllCards() {
    searchInput.value = '';
    filterCards(); // me tekst bosh, të gjitha kartelat përputhen
    searchInput.focus();
  }

  searchInput.addEventListener('input', filterCards);
  showAllButton.addEventListener('click', showAllCards);
}

initSearch();
