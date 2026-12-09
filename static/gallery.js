/* =====================================================================
   DEDICATED /gallery PAGE INTERACTIONS & MOTION
   - Slide-over multi-photo uploader (drag & drop + instant save)
   - Category filtering & stepped multi-photo lightbox
   - Subtle aperture float, curtain reveals, and fine-pointer 3D tilt
   ===================================================================== */
(function initializeVisualGallery() {
  const galleryHero = document.getElementById('gallery-top');
  if (!galleryHero) return;

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)');
  const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

  // ---------------------------------------------------------------------
  // 1. Slide-Over Multi-Photo Upload Drawer
  // ---------------------------------------------------------------------
  const drawer = document.getElementById('vg-upload-drawer');
  const drawerClose = document.getElementById('vg-drawer-close');
  const openButtons = Array.from(document.querySelectorAll('[data-vg-open-drawer]'));
  const dropzone = document.getElementById('vg-dropzone');
  const fileInput = document.getElementById('vg-file-input');
  const previewGrid = document.getElementById('vg-preview-grid');
  const titleInput = document.getElementById('vg-title-input');
  const captionInput = document.getElementById('vg-caption-input');
  const uploadForm = document.getElementById('vg-upload-form');
  const submitBtn = document.getElementById('vg-submit-btn');
  const statusEl = document.getElementById('vg-upload-status');

  let queuedFiles = [];
  let lastDrawerTrigger = null;

  function setStatus(text, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.classList.toggle('is-error', isError);
  }

  function renderPreviewQueue() {
    if (!previewGrid || !submitBtn) return;
    previewGrid.innerHTML = '';
    if (!queuedFiles.length) {
      previewGrid.hidden = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Upload to Gallery →';
      return;
    }

    previewGrid.hidden = false;
    submitBtn.disabled = false;
    submitBtn.textContent = queuedFiles.length === 1
      ? 'Upload 1 photograph →'
      : `Upload ${queuedFiles.length} photographs →`;

    queuedFiles.forEach((file) => {
      const box = document.createElement('div');
      box.className = 'vg-preview-thumb';
      const img = document.createElement('img');
      img.alt = file.name;
      const objUrl = URL.createObjectURL(file);
      img.src = objUrl;
      img.onload = () => URL.revokeObjectURL(objUrl);
      box.appendChild(img);
      previewGrid.appendChild(box);
    });
  }

  function stageFiles(fileList) {
    const incoming = Array.from(fileList || []).filter((f) => allowedMimes.has(f.type));
    const skipped = (fileList ? fileList.length : 0) - incoming.length;
    if (skipped > 0) {
      setStatus('Skipped unsupported file types (use JPEG, PNG, WebP, or AVIF).', true);
    } else {
      setStatus('');
    }
    queuedFiles = incoming.slice(0, 20);
    if (incoming.length > 20) {
      setStatus('Maximum 20 photos per upload batch.', true);
    }
    renderPreviewQueue();
  }

  function openDrawer(triggerEl) {
    if (!drawer) return;
    lastDrawerTrigger = triggerEl || document.activeElement;
    drawer.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        drawer.classList.add('active');
        drawerClose?.focus();
      });
    });
  }

  function closeDrawer() {
    if (!drawer || drawer.hidden) return;
    drawer.classList.remove('active');
    document.body.style.overflow = '';
    setTimeout(() => {
      if (!drawer.classList.contains('active')) drawer.hidden = true;
    }, 360);
    lastDrawerTrigger?.focus();
    lastDrawerTrigger = null;
  }

  openButtons.forEach((btn) => {
    btn.addEventListener('click', () => openDrawer(btn));
  });
  drawerClose?.addEventListener('click', closeDrawer);
  drawer?.addEventListener('click', (e) => {
    if (e.target === drawer) closeDrawer();
  });

  if (fileInput) {
    fileInput.addEventListener('change', () => stageFiles(fileInput.files));
  }

  if (dropzone) {
    ['dragenter', 'dragover'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
      });
    });
    dropzone.addEventListener('drop', (e) => {
      if (e.dataTransfer?.files?.length) {
        stageFiles(e.dataTransfer.files);
      }
    });
  }

  const readAsDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });

  uploadForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!queuedFiles.length || !submitBtn) return;

    const oversized = queuedFiles.find((f) => f.size > 12 * 1024 * 1024);
    if (oversized) {
      setStatus(`"${oversized.name}" exceeds the 12 MB per-photo limit.`, true);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Uploading...';
    setStatus('');

    try {
      const catInput = uploadForm.querySelector('input[name="vg-category"]:checked');
      const category = catInput ? catInput.value : 'events';
      const title = (titleInput?.value || '').trim();
      const caption = (captionInput?.value || '').trim();

      const files = await Promise.all(
        queuedFiles.map(async (file, idx) => ({
          filename: file.name,
          dataUrl: await readAsDataUrl(file),
          title: queuedFiles.length === 1 ? title : (title ? `${title} ${idx + 1}` : ''),
          caption,
          category
        }))
      );

      const res = await fetch('/api/gallery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files })
      });
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Upload failed');
      }

      setStatus('Saved to gallery. Refreshing view...');
      window.location.reload();
    } catch (err) {
      setStatus(err.message || 'Could not upload photographs.', true);
      submitBtn.disabled = false;
      renderPreviewQueue();
    }
  });

  // ---------------------------------------------------------------------
  // 2. Category Filtering, Fine-Pointer 3D Tilt & Stepped Lightbox
  // ---------------------------------------------------------------------
  const filterButtons = Array.from(document.querySelectorAll('[data-vg-filter]'));
  const cards = Array.from(document.querySelectorAll('.vg-card'));
  const triggers = Array.from(document.querySelectorAll('.vg-card-trigger'));

  if (filterButtons.length && cards.length) {
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.vgFilter || 'all';
        filterButtons.forEach((other) => {
          const active = other === btn;
          other.classList.toggle('is-active', active);
          other.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        cards.forEach((card) => {
          const visible = filter === 'all' || card.dataset.vgCategory === filter;
          card.classList.toggle('is-hidden', !visible);
        });
        requestAnimationFrame(() => {
          if (window.ScrollTrigger) window.ScrollTrigger.refresh();
        });
      });
    });
  }

  if (triggers.length && finePointer.matches && !motionQuery.matches) {
    triggers.forEach((trigger) => {
      trigger.addEventListener('mousemove', (e) => {
        const rect = trigger.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        trigger.style.setProperty('--tilt-rx', `${(-ny * 5.5).toFixed(2)}deg`);
        trigger.style.setProperty('--tilt-ry', `${(nx * 5.5).toFixed(2)}deg`);
      });
      trigger.addEventListener('mouseleave', () => {
        trigger.style.setProperty('--tilt-rx', '0deg');
        trigger.style.setProperty('--tilt-ry', '0deg');
      });
    });
  }

  const lightbox = document.getElementById('vg-lightbox');
  const lbClose = document.getElementById('vg-lightbox-close');
  const lbPrev = document.getElementById('vg-lightbox-prev');
  const lbNext = document.getElementById('vg-lightbox-next');
  const lbCounter = document.getElementById('vg-lightbox-counter');
  const lbImg = document.getElementById('vg-lightbox-img');
  const lbTitle = document.getElementById('vg-lightbox-title');
  const lbDesc = document.getElementById('vg-lightbox-desc');
  let activeLbIndex = 0;
  let lastLbTrigger = null;

  function visibleTriggers() {
    return triggers.filter((t) => {
      const card = t.closest('.vg-card');
      return !card || !card.classList.contains('is-hidden');
    });
  }

  function showLightboxAt(idx, { focusClose = false } = {}) {
    const pool = visibleTriggers();
    if (!lightbox || !lbImg || !pool.length) return;
    activeLbIndex = ((idx % pool.length) + pool.length) % pool.length;
    const item = pool[activeLbIndex];
    const src = item.dataset.vgSrc;
    if (!src) return;

    lbImg.src = src;
    lbImg.alt = item.dataset.vgCaption || item.dataset.vgTitle || 'Club photograph';
    if (lbTitle) lbTitle.textContent = item.dataset.vgTitle || item.dataset.vgCat || '';
    if (lbDesc) lbDesc.textContent = item.dataset.vgCaption || '';
    if (lbCounter) {
      lbCounter.textContent = `${String(activeLbIndex + 1).padStart(2, '0')} / ${String(pool.length).padStart(2, '0')}`;
    }

    const multi = pool.length > 1;
    if (lbPrev) lbPrev.hidden = !multi;
    if (lbNext) lbNext.hidden = !multi;

    if (lightbox.hidden) {
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
    }
    if (focusClose) lbClose?.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lbImg) lbImg.src = '';
    lastLbTrigger?.focus();
    lastLbTrigger = null;
  }

  triggers.forEach((trigger) => {
    trigger.addEventListener('click', () => {
      lastLbTrigger = trigger;
      const pool = visibleTriggers();
      showLightboxAt(Math.max(0, pool.indexOf(trigger)), { focusClose: true });
    });
  });

  lbPrev?.addEventListener('click', () => showLightboxAt(activeLbIndex - 1));
  lbNext?.addEventListener('click', () => showLightboxAt(activeLbIndex + 1));
  lbClose?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', (e) => {
    if (e.target === lightbox || e.target.classList.contains('lightbox-stage')) closeLightbox();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (drawer && !drawer.hidden) closeDrawer();
      else if (lightbox && !lightbox.hidden) closeLightbox();
      return;
    }
    if (lightbox && !lightbox.hidden) {
      if (e.key === 'ArrowLeft') showLightboxAt(activeLbIndex - 1);
      else if (e.key === 'ArrowRight') showLightboxAt(activeLbIndex + 1);
    }
  });

  // ---------------------------------------------------------------------
  // 3. Unconventional Spatial Depth & Reveals (Respects Reduced Motion)
  // ---------------------------------------------------------------------
  const glassStage = document.getElementById('vg-empty-stage');
  const glassPlanes = Array.from(document.querySelectorAll('[data-vg-depth]'));
  if (glassStage && glassPlanes.length && finePointer.matches && !motionQuery.matches) {
    let targetNx = 0;
    let targetNy = 0;
    let currNx = 0;
    let currNy = 0;
    let parallaxRaf = 0;

    const stepPlanes = () => {
      currNx += (targetNx - currNx) * 0.1;
      currNy += (targetNy - currNy) * 0.1;

      glassPlanes.forEach((plane) => {
        const depth = Number(plane.dataset.vgDepth || 0.5);
        const tx = (currNx * depth * 22).toFixed(2);
        const ty = (currNy * depth * 16).toFixed(2);
        plane.style.setProperty('--px', `${tx}px`);
        plane.style.setProperty('--py', `${ty}px`);
      });

      if (Math.abs(targetNx - currNx) > 0.002 || Math.abs(targetNy - currNy) > 0.002) {
        parallaxRaf = requestAnimationFrame(stepPlanes);
      } else {
        parallaxRaf = 0;
      }
    };

    const kickoffPlanes = () => {
      if (!parallaxRaf) parallaxRaf = requestAnimationFrame(stepPlanes);
    };

    glassStage.addEventListener('pointermove', (e) => {
      const rect = glassStage.getBoundingClientRect();
      targetNx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      targetNy = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      kickoffPlanes();
    }, { passive: true });

    glassStage.addEventListener('pointerleave', () => {
      targetNx = 0;
      targetNy = 0;
      kickoffPlanes();
    }, { passive: true });
  }

  if (!window.gsap || !window.ScrollTrigger || motionQuery.matches) return;
  gsap.registerPlugin(ScrollTrigger);

  const mm = gsap.matchMedia();
  mm.add('(min-width: 769px)', () => {
    const curtains = gsap.utils.toArray('[data-vg-curtain]');
    curtains.forEach((curtain) => {
      gsap.fromTo(
        curtain,
        { clipPath: 'inset(14% 0% 0% 0% round 2px)', opacity: 0.3 },
        {
          clipPath: 'inset(0% 0% 0% 0% round 2px)',
          opacity: 1,
          duration: 0.85,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: curtain,
            start: 'top 90%',
            toggleActions: 'play none none reverse'
          }
        }
      );
    });

    return () => {
      curtains.forEach((el) => {
        el.style.removeProperty('transform');
        el.style.removeProperty('clip-path');
        el.style.removeProperty('opacity');
      });
    };
  });
})();
