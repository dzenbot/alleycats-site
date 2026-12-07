(() => {
  const reviewsUrl = "reviews.html";
  const section = document.querySelector("[data-google-reviews]");

  const animateReviewTitle = () => {
    const title = section?.querySelector("h2");
    const canAnimate = window.matchMedia(
      "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
    ).matches;
    if (!title || !canAnimate) return;

    const label = title.textContent.trim();
    const fragment = document.createDocumentFragment();
    let letterIndex = 0;

    label.split(/(\s+)/).forEach((part) => {
      if (/^\s+$/.test(part)) {
        fragment.append(document.createTextNode(part));
        return;
      }

      const word = document.createElement("span");
      word.className = "review-title-word";
      word.setAttribute("aria-hidden", "true");

      [...part].forEach((character) => {
        const letter = document.createElement("span");
        letter.className = "review-title-letter";
        letter.style.setProperty("--letter-index", letterIndex);
        letter.textContent = character;
        word.appendChild(letter);
        letterIndex += 1;
      });

      fragment.appendChild(word);
    });

    title.setAttribute("aria-label", label);
    title.replaceChildren(fragment);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        title.classList.add("is-waving");
        observer.disconnect();
      },
      { threshold: 0.55 },
    );
    observer.observe(title);
  };

  animateReviewTitle();

  const grid = section?.querySelector("[data-review-grid]");
  const summary = section?.querySelector("[data-review-summary]");
  const attribution = section?.querySelector("[data-review-attribution]");

  const setReviewCount = (count) => {
    if (!grid) return;
    [...grid.classList]
      .filter((className) => className.startsWith("review-count-"))
      .forEach((className) => grid.classList.remove(className));
    grid.classList.add(`review-count-${Math.max(1, Math.min(5, count))}`);
  };

  const showFallbackReviews = () => {
    if (!section || !grid) return;
    section.classList.remove("is-loading");
    section.classList.add("has-fallback-reviews");
    grid.querySelector("[data-review-loading]")?.remove();
    grid.setAttribute("aria-busy", "false");
    setReviewCount(grid.querySelectorAll(".google-review").length);
  };

  if (!section || !grid) return;

  const makeCardInteractive = (card, url) => {
    if (!url || card.dataset.reviewUrl) return;

    card.dataset.reviewUrl = url;
    card.tabIndex = 0;
    card.setAttribute("role", "link");
    card.setAttribute("aria-label", "Read the full review on Google Maps");

    const openReview = () => {
      window.open(url, "_blank", "noopener,noreferrer");
    };

    card.addEventListener("click", (event) => {
      if (event.target.closest("a")) return;
      openReview();
    });
    card.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openReview();
    });
  };

  section.querySelectorAll(".google-review").forEach((card) => {
    makeCardInteractive(
      card,
      card.querySelector(".google-review-author")?.href || reviewsUrl,
    );
  });

  const createStars = (rating = 5, extraClass = "") => {
    const normalizedRating = Math.max(0, Math.min(5, Number(rating) || 0));
    const element = document.createElement("span");
    element.className = `google-rating-stars ${extraClass}`.trim();
    element.style.setProperty(
      "--rating-percent",
      `${Math.round((normalizedRating / 5) * 10000) / 100}%`,
    );
    element.setAttribute("aria-label", `${normalizedRating} out of 5 stars`);
    return element;
  };

  const createReview = (review) => {
    const card = document.createElement("figure");
    card.className = "google-review";
    makeCardInteractive(card, review.googleMapsURI || reviewsUrl);

    const quote = document.createElement("blockquote");
    quote.textContent = `“${review.text}”`;

    const footer = document.createElement("figcaption");
    const author = document.createElement("a");
    const authorDetails = document.createElement("span");
    const authorName = document.createElement("strong");
    const reviewMeta = document.createElement("small");
    const attribution = review.authorAttribution;

    author.className = "google-review-author";
    author.href = review.googleMapsURI || reviewsUrl;
    author.target = "_blank";
    author.rel = "noopener noreferrer";

    if (attribution?.photoURI) {
      const avatar = document.createElement("img");
      avatar.src = attribution.photoURI;
      avatar.alt = "";
      avatar.referrerPolicy = "no-referrer";
      author.appendChild(avatar);
    }

    authorName.textContent = attribution?.displayName || "Google reviewer";
    reviewMeta.append(
      createStars(review.rating, "google-review-stars"),
      document.createTextNode(
        review.relativePublishTimeDescription
          ? ` · ${review.relativePublishTimeDescription}`
          : "",
      ),
    );
    authorDetails.append(authorName, reviewMeta);
    author.appendChild(authorDetails);
    footer.appendChild(author);

    card.append(quote, footer);
    return card;
  };

  const showReviews = async () => {
    const response = await fetch("data/google-reviews.json");
    if (!response.ok) {
      throw new Error(`Review JSON request failed (${response.status}).`);
    }

    const place = await response.json();
    const reviews = place.reviews;
    if (!Array.isArray(reviews) || !reviews.length) {
      throw new Error("No eligible Google reviews were published.");
    }

    const cards = reviews.map(createReview);
    grid.replaceChildren(...cards);
    setReviewCount(cards.length);
    grid.setAttribute("aria-busy", "false");
    section.classList.remove("is-loading");
    section.classList.add("has-live-reviews");

    if (place.rating) {
      const count = place.userRatingCount
        ? ` from ${place.userRatingCount.toLocaleString()} reviews`
        : "";
      const summaryText = document.createElement("span");
      summaryText.textContent = `${place.rating.toFixed(1)} on Google${count}`;
      summary.replaceChildren(
        createStars(place.rating, "google-summary-stars"),
        summaryText,
      );
      summary.hidden = false;
    }

    attribution.hidden = false;
  };

  showReviews().catch((error) => {
    showFallbackReviews();
    console.warn(
      "Published Google reviews were unavailable; showing fallback reviews.",
      error,
    );
  });
})();
