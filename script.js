/* What Embers Remain — small interactions and a fixed parallax starfield. */

(function () {
  "use strict";

  /* mobile navigation */
  var navToggle = document.querySelector(".nav-toggle");
  var siteNav = document.getElementById("site-nav");

  if (navToggle && siteNav) {
    navToggle.addEventListener("click", function () {
      var open = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", String(!open));
      siteNav.classList.toggle("is-open", !open);
    });

    siteNav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        navToggle.setAttribute("aria-expanded", "false");
        siteNav.classList.remove("is-open");
      });
    });
  }

  /* FAQ accordion */
  var faqButtons = Array.prototype.slice.call(document.querySelectorAll(".faq-q"));

  function setFaqState(button, open) {
    var item = button.closest(".faq-item");
    var answer = document.getElementById(button.getAttribute("aria-controls"));
    button.setAttribute("aria-expanded", String(open));
    item.classList.toggle("is-open", open);
    if (answer) {
      answer.setAttribute("aria-hidden", String(!open));
      if ("inert" in answer) {
        answer.inert = !open;
      }
    }
  }

  faqButtons.forEach(function (button) {
    setFaqState(button, button.getAttribute("aria-expanded") === "true");

    button.addEventListener("click", function () {
      var isOpen = button.getAttribute("aria-expanded") === "true";

      faqButtons.forEach(function (other) {
        if (other !== button) {
          setFaqState(other, false);
        }
      });

      setFaqState(button, !isOpen);
    });
  });

  /* artwork lightbox */
  var cards = Array.prototype.slice.call(document.querySelectorAll(".art-card"));
  var lightbox = document.getElementById("lightbox");
  var lightboxImg = document.getElementById("lightbox-img");
  var lightboxCaption = document.getElementById("lightbox-caption");
  var lightboxCount = document.getElementById("lightbox-count");
  var closeButton = lightbox ? lightbox.querySelector(".lightbox-close") : null;
  var prevButton = lightbox ? lightbox.querySelector(".lightbox-nav--prev") : null;
  var nextButton = lightbox ? lightbox.querySelector(".lightbox-nav--next") : null;
  var current = 0;
  var lastFocus = null;

  function showArtwork(index) {
    if (!cards.length || !lightbox) return;
    current = (index + cards.length) % cards.length;
    var card = cards[current];
    var image = card.querySelector("img");
    lightboxImg.src = card.getAttribute("data-full") || (image ? image.src : "");
    lightboxImg.alt = image ? image.alt : "";
    lightboxCaption.textContent = card.getAttribute("data-caption") || "";
    lightboxCount.textContent = current + 1 + " / " + cards.length;
  }

  function openLightbox(index) {
    if (!lightbox) return;
    lastFocus = document.activeElement;
    showArtwork(index);
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    closeButton.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus();
    }
  }

  cards.forEach(function (card, index) {
    card.addEventListener("click", function () {
      openLightbox(index);
    });
  });

  if (lightbox) {
    closeButton.addEventListener("click", closeLightbox);
    prevButton.addEventListener("click", function () {
      showArtwork(current - 1);
    });
    nextButton.addEventListener("click", function () {
      showArtwork(current + 1);
    });

    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (lightbox.hidden) return;

      if (event.key === "Escape") {
        closeLightbox();
      } else if (event.key === "ArrowLeft") {
        showArtwork(current - 1);
      } else if (event.key === "ArrowRight") {
        showArtwork(current + 1);
      } else if (event.key === "Tab") {
        var focusable = [closeButton, prevButton, nextButton];
        var position = focusable.indexOf(document.activeElement);
        if (event.shiftKey && position <= 0) {
          event.preventDefault();
          focusable[focusable.length - 1].focus();
        } else if (!event.shiftKey && position === focusable.length - 1) {
          event.preventDefault();
          focusable[0].focus();
        }
      }
    });
  }

  /* mailing-list forms: local front-end only */
  document.querySelectorAll("[data-signup]").forEach(function (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var input = form.querySelector('input[type="email"]');
      var status = form.querySelector(".form-status");
      var value = input ? input.value.trim() : "";
      var valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

      if (!valid) {
        if (status) status.textContent = "That email looks wrong. Try again?";
        if (input) {
          input.setAttribute("aria-invalid", "true");
          input.focus();
        }
        return;
      }

      if (input) input.removeAttribute("aria-invalid");
      if (status) {
        status.textContent =
          "You’re on the list. I’ll only email when there’s an actual update.";
      }
      form.reset();
    });
  });

  /* fixed starfield — three slow parallax layers, one occasional shooting star */
  (function () {
    var canvas = document.getElementById("starfield");
    if (!canvas) return;

    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    var reduced = reduceQuery.matches;
    var width = 0;
    var height = 0;
    var dpr = 1;
    var stars = [];
    var shooting = null;
    var nextShootAt = 0;
    var timer = null;
    var running = false;
    var lastFrame = 0;
    var elapsed = 0;
    var scrollingUntil = 0;

    var starColors = [
      [230, 237, 245],
      [230, 237, 245],
      [230, 237, 245],
      [169, 182, 198],
      [188, 212, 255],
      [255, 214, 196],
      [255, 196, 150]
    ];

    var layers = [
      { share: 0.6, rMin: 0.5, rMax: 0.9, alpha: 0.42, drift: 1.4, twinkle: 1.4, parallax: 0.035 },
      { share: 0.28, rMin: 0.9, rMax: 1.4, alpha: 0.56, drift: 2.4, twinkle: 2.2, parallax: 0.09 },
      { share: 0.12, rMin: 1.4, rMax: 2.1, alpha: 0.72, drift: 4.2, twinkle: 3, parallax: 0.18 }
    ];

    function rand(min, max) {
      return min + Math.random() * (max - min);
    }

    function makeStars() {
      var area = width * height;
      var count = Math.round(area / 12500);
      count = Math.max(50, Math.min(110, count));
      stars = [];

      layers.forEach(function (layer, layerIndex) {
        var amount = Math.round(count * layer.share);
        var angle = rand(0.32, 0.62) + layerIndex * 0.05;

        for (var i = 0; i < amount; i += 1) {
          var drift = layer.drift * rand(0.75, 1.3);
          stars.push({
            x: Math.random() * width,
            y: Math.random() * height,
            r: rand(layer.rMin, layer.rMax),
            a: layer.alpha * rand(0.7, 1.15),
            vx: Math.cos(angle) * drift,
            vy: Math.sin(angle) * drift,
            speed: layer.twinkle * rand(0.6, 1.4),
            phase: Math.random() * Math.PI * 2,
            layer: layerIndex,
            color: starColors[Math.floor(Math.random() * starColors.length)]
          });
        }
      });
    }

    function paintStar(star, alpha, halo, drawX, drawY) {
      var x = drawX === undefined ? star.x : drawX;
      var y = drawY === undefined ? star.y : drawY;

      if (halo) {
        ctx.beginPath();
        ctx.arc(x, y, star.r * 3.2, 0, Math.PI * 2);
        ctx.fillStyle =
          "rgba(" + star.color[0] + "," + star.color[1] + "," + star.color[2] + "," + (alpha * 0.14).toFixed(3) + ")";
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, Math.PI * 2);
      ctx.fillStyle =
        "rgba(" + star.color[0] + "," + star.color[1] + "," + star.color[2] + "," + alpha.toFixed(3) + ")";
      ctx.fill();
    }

    function drawStatic() {
      ctx.clearRect(0, 0, width, height);
      stars.forEach(function (star) {
        paintStar(star, star.a, star.layer === 2);
      });
    }

    function makeShootingStar(now) {
      var direction = Math.random() < 0.5 ? 1 : -1;
      var angle = rand(0.34, 0.58);
      var speed = rand(360, 560);
      var startX = direction === 1 ? rand(width * 0.05, width * 0.55) : rand(width * 0.45, width * 0.95);

      shooting = {
        x: startX,
        y: rand(-20, height * 0.38),
        vx: Math.cos(angle) * speed * direction,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: rand(0.75, 1.25)
      };
      nextShootAt = now + rand(12000, 26000);
    }

    function paintShootingStar() {
      if (!shooting) return;

      var fade = Math.max(0, 1 - shooting.life / shooting.maxLife);
      var tailX = shooting.x - shooting.vx * 0.14;
      var tailY = shooting.y - shooting.vy * 0.14;
      var gradient = ctx.createLinearGradient(tailX, tailY, shooting.x, shooting.y);
      gradient.addColorStop(0, "rgba(255, 122, 61, 0)");
      gradient.addColorStop(1, "rgba(255, 226, 208, " + (0.8 * fade).toFixed(3) + ")");

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(shooting.x, shooting.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(shooting.x, shooting.y, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 244, 235, " + (0.9 * fade).toFixed(3) + ")";
      ctx.fill();
      ctx.restore();
    }

    function drawFrame() {
      if (!running) return;

      var now = window.performance.now();
      var delta = Math.min(now - lastFrame, 140);
      lastFrame = now;
      elapsed += delta;

      ctx.clearRect(0, 0, width, height);
      var seconds = elapsed / 1000;
      var scroll = window.scrollY || window.pageYOffset || 0;

      stars.forEach(function (star) {
        star.x += star.vx * (delta / 1000);
        star.y += star.vy * (delta / 1000);

        if (star.x > width + 3) star.x = -3;
        if (star.x < -3) star.x = width + 3;
        if (star.y > height + 3) star.y = -3;
        if (star.y < -3) star.y = height + 3;

        var drawY = star.y - scroll * layers[star.layer].parallax;
        drawY = ((drawY % height) + height) % height;

        var twinkle = 0.55 + 0.45 * Math.sin(seconds * star.speed + star.phase);
        paintStar(star, star.a * twinkle, star.layer === 2, star.x, drawY);
      });

      if (!shooting && now >= nextShootAt) {
        makeShootingStar(now);
      }

      if (shooting) {
        shooting.life += delta / 1000;
        shooting.x += shooting.vx * (delta / 1000);
        shooting.y += shooting.vy * (delta / 1000);
        paintShootingStar();

        if (
          shooting.life >= shooting.maxLife ||
          shooting.x < -160 ||
          shooting.x > width + 160 ||
          shooting.y > height + 160
        ) {
          shooting = null;
        }
      }

      var gate = now < scrollingUntil ? 50 : 83;
      timer = window.setTimeout(drawFrame, gate);
    }

    function start() {
      if (running || reduced) return;
      running = true;
      lastFrame = window.performance.now();
      timer = window.setTimeout(drawFrame, 83);
    }

    function stop() {
      running = false;
      if (timer) {
        window.clearTimeout(timer);
        timer = null;
      }
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      makeStars();
      shooting = null;
      nextShootAt = window.performance.now() + rand(12000, 26000);

      if (reduced) {
        drawStatic();
      }
    }

    resize();

    if (!reduced) {
      start();
    }

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener(
      "scroll",
      function () {
        scrollingUntil = window.performance.now() + 220;
      },
      { passive: true }
    );

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    });

    if (typeof reduceQuery.addEventListener === "function") {
      reduceQuery.addEventListener("change", function (event) {
        reduced = event.matches;
        if (reduced) {
          stop();
          resize();
          drawStatic();
        } else {
          resize();
          start();
        }
      });
    }
  })();

  /* contributor carousel */
  var carousel = document.querySelector("[data-artist-carousel]");
  if (carousel) {
    var track = carousel.querySelector(".artist-track");
    var slides = Array.prototype.slice.call(
      carousel.querySelectorAll(".artist-slide")
    );
    var dots = Array.prototype.slice.call(
      carousel.querySelectorAll("[data-carousel-dots] button")
    );
    var prevBtn = carousel.querySelector("[data-carousel-prev]");
    var nextBtn = carousel.querySelector("[data-carousel-next]");
    var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    var activeIndex = 0;
    var ticking = false;

    function centerFor(index) {
      var slide = slides[index];
      return (
        slide.offsetLeft +
        slide.offsetWidth / 2 -
        track.clientWidth / 2
      );
    }

    function setActive(index) {
      if (index === activeIndex) return;
      activeIndex = index;
      slides.forEach(function (slide, i) {
        slide.classList.toggle("is-active", i === index);
      });
      dots.forEach(function (dot, i) {
        dot.classList.toggle("is-active", i === index);
        if (i === index) {
          dot.setAttribute("aria-current", "true");
        } else {
          dot.removeAttribute("aria-current");
        }
      });
      if (prevBtn) prevBtn.disabled = index === 0;
      if (nextBtn) nextBtn.disabled = index === slides.length - 1;
    }

    function goTo(index, instant) {
      var next = Math.max(0, Math.min(slides.length - 1, index));
      track.scrollTo({
        left: centerFor(next),
        behavior: instant || motionQuery.matches ? "auto" : "smooth"
      });
      setActive(next);
    }

    function nearestIndex() {
      var center = track.scrollLeft + track.clientWidth / 2;
      var best = 0;
      var bestDistance = Infinity;
      slides.forEach(function (slide, i) {
        var slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
        var distance = Math.abs(slideCenter - center);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = i;
        }
      });
      return best;
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        setActive(nearestIndex());
      });
    }

    track.addEventListener("scroll", onScroll, { passive: true });

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        goTo(activeIndex - 1);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        goTo(activeIndex + 1);
      });
    }

    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () {
        goTo(i);
      });
    });

    track.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(activeIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(activeIndex + 1);
      }
    });

    window.addEventListener("resize", function () {
      goTo(activeIndex, true);
    });

    function initCarousel() {
      if (!slides.length) return;
      goTo(slides.length > 1 ? 1 : 0, true);
    }

    if (document.readyState === "complete") {
      initCarousel();
    } else {
      window.addEventListener("load", initCarousel);
    }
  }

  /* footer year */
  var year = document.getElementById("year");
  if (year) {
    year.textContent = String(new Date().getFullYear());
  }
})();
