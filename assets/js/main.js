const inquiryForm = document.querySelector('.inquiry-form');
const formStatus = document.querySelector('.form-status');
const navSlogan = document.querySelector('.nav-slogan');
const profileFrame = document.querySelector('.profile-frame');
const profileImages = profileFrame ? [...profileFrame.querySelectorAll('.profile-img')] : [];
const scrollTopButton = document.querySelector('.scroll-top-button');
const scrollProgressRing = document.querySelector('.scroll-progress-value');
const floatingWhatsApp = document.querySelector('.mobile-floating-whatsapp');
const contactSection = document.querySelector('#contact');
const scrollProgressCircumference = 2 * Math.PI * 28;
const slogans = [
    'Smart growth. Steady support.',
    'Thoughtful research. Clear decisions.',
    'Your Amazon store, in capable hands.',
    'From busy storefront to better business.'
];
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const heroImageHold = 4500;
const heroTransitionDuration = prefersReducedMotion ? 220 : 680;

let scrollProgressFrame = 0;

const updateScrollProgress = () => {
    scrollProgressFrame = 0;

    const scrollableDistance = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollableDistance > 0
        ? Math.min(Math.max(window.scrollY / scrollableDistance, 0), 1)
        : 0;
    if (scrollProgressRing) {
        scrollProgressRing.style.strokeDashoffset = `${scrollProgressCircumference * (1 - progress)}`;
    }

    if (scrollTopButton) {
        scrollTopButton.classList.toggle('is-visible', window.scrollY > 400);
    }
};

const scheduleScrollProgressUpdate = () => {
    if (!scrollProgressFrame) {
        scrollProgressFrame = window.requestAnimationFrame(updateScrollProgress);
    }
};

window.addEventListener('scroll', scheduleScrollProgressUpdate, { passive: true });
window.addEventListener('resize', scheduleScrollProgressUpdate);

if (scrollTopButton) {
    scrollTopButton.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        });
    });
}

scheduleScrollProgressUpdate();

if (!prefersReducedMotion) {
    let sloganIndex = 0;
    const mobileSlogan = document.querySelector('.mobile-slogan-text');
    window.setInterval(() => {
        if (navSlogan && navSlogan.parentElement) {
            navSlogan.parentElement.classList.add('is-changing');
        }
        window.setTimeout(() => {
            sloganIndex = (sloganIndex + 1) % slogans.length;
            if (navSlogan) {
                navSlogan.textContent = slogans[sloganIndex];
            }
            if (mobileSlogan) {
                mobileSlogan.textContent = slogans[sloganIndex];
            }
            if (navSlogan && navSlogan.parentElement) {
                navSlogan.parentElement.classList.remove('is-changing');
            }
        }, 450);
    }, 4200);
}

const loadHeroImages = async () => {
    const profileWrapper = document.querySelector('.profile-wrapper');
    const manifestController = new AbortController();
    let disposed = false;
    let holdTimer = 0;
    let transitionTimer = 0;
    let holdStartedAt = 0;
    let transitionStartedAt = 0;
    let remainingHold = heroImageHold;
    let remainingTransition = heroTransitionDuration;
    let waitingForNextImage = false;
    let preparingTransition = false;
    let isTransitioning = false;
    let isHovered = false;
    let activeImage = profileImages.find((image) => image.classList.contains('is-active'));
    let nextImage;
    let imagePaths = [];
    let currentIndex = -1;
    let preparedNext = null;
    let preparedNextPromise;

    const clearHoldTimer = () => {
        if (holdTimer) {
            window.clearTimeout(holdTimer);
            holdTimer = 0;
        }
    };

    const clearTransitionTimer = () => {
        if (transitionTimer) {
            window.clearTimeout(transitionTimer);
            transitionTimer = 0;
        }
    };

    const cleanup = () => {
        disposed = true;
        manifestController.abort();
        clearHoldTimer();
        clearTransitionTimer();
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('pagehide', cleanup);
        if (profileWrapper) {
            profileWrapper.removeEventListener('pointerenter', handlePointerEnter);
            profileWrapper.removeEventListener('pointerleave', handlePointerLeave);
        }
        profileFrame.classList.remove('is-transitioning', 'is-paused');
        profileImages.forEach((image) => image.classList.remove('is-incoming', 'is-outgoing'));
    };

    const findNextDecodedImage = async () => {
        for (let offset = 1; offset < imagePaths.length; offset += 1) {
            if (disposed) {
                return null;
            }

            const index = (currentIndex + offset) % imagePaths.length;
            const path = imagePaths[index];
            const image = new Image();
            image.src = path;

            try {
                await image.decode();
                return { index, path };
            } catch (error) {
                console.error(`Unable to decode hero image "${path}"; skipping it.`, error);
            }
        }

        return null;
    };

    const prepareNextImage = () => {
        preparedNext = null;
        preparedNextPromise = findNextDecodedImage().then((candidate) => {
            preparedNext = candidate;
            return candidate;
        });
    };

    const scheduleHold = (delay = heroImageHold) => {
        clearHoldTimer();
        remainingHold = delay;

        if (disposed || document.hidden || isHovered || imagePaths.length < 2) {
            return;
        }

        holdStartedAt = performance.now();
        holdTimer = window.setTimeout(() => {
            holdTimer = 0;
            remainingHold = 0;
            waitingForNextImage = true;
            startPreparedTransition();
        }, delay);
    };

    const finishTransition = () => {
        clearTransitionTimer();
        if (disposed || !isTransitioning) {
            return;
        }

        const outgoingImage = activeImage;
        activeImage = nextImage;
        activeImage.classList.remove('is-incoming');
        activeImage.classList.add('is-active');
        activeImage.removeAttribute('aria-hidden');
        activeImage.alt = 'Malik M. Usman';
        outgoingImage.classList.remove('is-active', 'is-outgoing');
        outgoingImage.alt = '';
        outgoingImage.setAttribute('aria-hidden', 'true');
        profileFrame.classList.remove('is-transitioning');
        if (isHovered) {
            profileFrame.classList.add('is-paused');
        } else {
            profileFrame.classList.remove('is-paused');
        }
        isTransitioning = false;
        currentIndex = preparedNext.index;
        remainingTransition = heroTransitionDuration;
        waitingForNextImage = false;
        prepareNextImage();
        if (!isHovered) {
            scheduleHold();
        }
    };

    const scheduleTransitionFinish = (delay = heroTransitionDuration) => {
        clearTransitionTimer();

        if (disposed || document.hidden || !isTransitioning) {
            return;
        }

        remainingTransition = delay;
        transitionStartedAt = performance.now();
        transitionTimer = window.setTimeout(finishTransition, delay);
    };

    const beginTransition = (candidate) => {
        if (disposed || document.hidden || isTransitioning || !candidate) {
            return;
        }

        nextImage = profileImages.find((image) => image !== activeImage);
        nextImage.src = candidate.path;
        nextImage.alt = '';
        nextImage.setAttribute('aria-hidden', 'true');
        nextImage.classList.add('is-incoming');
        activeImage.classList.add('is-outgoing');
        profileFrame.classList.add('is-transitioning');
        isTransitioning = true;
        waitingForNextImage = false;
        scheduleTransitionFinish();
    };

    const startPreparedTransition = async () => {
        if (preparingTransition) {
            return;
        }

        preparingTransition = true;
        try {
            const candidate = preparedNext || await preparedNextPromise;
            if (disposed) {
                return;
            }

            if (!candidate) {
                waitingForNextImage = false;
                prepareNextImage();
                if (!isHovered) {
                    scheduleHold();
                }
                return;
            }

            if (!document.hidden) {
                beginTransition(candidate);
            }
        } finally {
            preparingTransition = false;
        }
    };

    const handlePointerEnter = () => {
        if (isHovered || disposed) {
            return;
        }

        isHovered = true;
        profileFrame.classList.add('is-paused');
        if (holdTimer) {
            remainingHold = Math.max(0, remainingHold - (performance.now() - holdStartedAt));
            clearHoldTimer();
        }
    };

    const handlePointerLeave = () => {
        if (!isHovered || disposed) {
            return;
        }

        isHovered = false;
        if (!document.hidden) {
            profileFrame.classList.remove('is-paused');
            if (!isTransitioning) {
                if (waitingForNextImage) {
                    startPreparedTransition();
                } else {
                    scheduleHold(remainingHold);
                }
            }
        }
    };

    const handleVisibilityChange = () => {
        if (document.hidden) {
            profileFrame.classList.add('is-paused');

            if (holdTimer) {
                remainingHold = Math.max(0, remainingHold - (performance.now() - holdStartedAt));
                clearHoldTimer();
            }

            if (transitionTimer) {
                remainingTransition = Math.max(0, remainingTransition - (performance.now() - transitionStartedAt));
                clearTransitionTimer();
            }

            return;
        }

        if (!isHovered) {
            profileFrame.classList.remove('is-paused');
        }

        if (isTransitioning) {
            scheduleTransitionFinish(remainingTransition);
        } else if (waitingForNextImage) {
            if (!isHovered) {
                startPreparedTransition();
            }
        } else if (!isHovered) {
            scheduleHold(remainingHold);
        }
    };

    if (profileWrapper) {
        profileWrapper.addEventListener('pointerenter', handlePointerEnter);
        profileWrapper.addEventListener('pointerleave', handlePointerLeave);
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', cleanup);

    try {
        const response = await fetch('./assets/images/hero/manifest.json', { signal: manifestController.signal });
        if (!response.ok) {
            throw new Error(`Image manifest request failed with status ${response.status}.`);
        }

        const manifest = await response.json();
        if (disposed) {
            return;
        }
        if (!Array.isArray(manifest.images) || !manifest.images.every((image) => typeof image === 'string')) {
            throw new Error('Image manifest must contain an images array of file paths.');
        }

        imagePaths = [...new Set(manifest.images)];
        const currentPath = new URL(activeImage.src).pathname;
        currentIndex = imagePaths.findIndex((imagePath) => new URL(imagePath, document.baseURI).pathname === currentPath);

        if (currentIndex === -1 && imagePaths.length > 0) {
            currentIndex = 0;
            activeImage.src = imagePaths[0];
        }

        if (imagePaths.length >= 2 && profileImages.length === 2) {
            prepareNextImage();
            scheduleHold();
        }
    } catch (error) {
        cleanup();
        if (error.name !== 'AbortError') {
            console.error('Unable to initialize the hero image cycle.', error);
        }
    }
};

if (profileFrame && profileImages.length > 0) {
    loadHeroImages();
}

// Dynamic Ripple Effect & Touch Feedback on buttons (excludes .scroll-top-button so SVG ring isn't clipped)
document.addEventListener('pointerdown', (e) => {
    const target = e.target.closest('.btn, .nav-cta-btn, .mobile-floating-whatsapp, .mobile-nav-toggle, .mobile-nav-close');
    if (!target) return;

    if ('vibrate' in navigator) {
        navigator.vibrate(12);
    }

    const rect = target.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'btn-ripple';

    const size = Math.max(rect.width, rect.height);
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;

    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;

    target.appendChild(ripple);
    setTimeout(() => ripple.remove(), 650);
});

// Prevent selecting past dates in Preferred Date input
const preferredDateInput = inquiryForm ? inquiryForm.querySelector('input[name="date"]') : null;
if (preferredDateInput) {
    const now = new Date();
    const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];
    preferredDateInput.min = localToday;
}

// Form submission handler (Direct WhatsApp; Web3Forms email can be added once access key is ready)
const whatsappSubmitBtn = inquiryForm ? inquiryForm.querySelector('.btn-whatsapp-submit') : null;
const whatsappOriginalHTML = whatsappSubmitBtn ? whatsappSubmitBtn.innerHTML : '';

const setFormStatus = (message, isError = false) => {
    if (!formStatus) return;
    formStatus.textContent = message;
    formStatus.classList.toggle('is-error', isError);
};

if (inquiryForm) {
    inquiryForm.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!inquiryForm.reportValidity()) return;

        const formData = new FormData(inquiryForm);
        const preferredDate = String(formData.get('date') || '').trim();
        const timeSlot = String(formData.get('time_slot') || '').trim();
        const lines = [
            'Hi Malik Usman, I have an Amazon store inquiry:',
            '',
            `*Name:* ${formData.get('name')}`,
            `*Email:* ${formData.get('email')}`,
            `*Phone / WhatsApp:* ${formData.get('phone')}`,
            `*Business Type:* ${formData.get('business_type')}`,
            `*Service Needed:* ${formData.get('service')}`
        ];
        if (preferredDate) lines.push(`*Preferred Date:* ${preferredDate}`);
        if (timeSlot) lines.push(`*Time Slot:* ${timeSlot}`);
        lines.push('', `*Message:*\n${formData.get('message')}`);

        const whatsappMessage = lines.join('\n');

        const whatsappUrl = `https://wa.me/923009685659?text=${encodeURIComponent(whatsappMessage)}`;
        window.open(whatsappUrl, '_blank', 'noopener,noreferrer');

        if (whatsappSubmitBtn) {
            whatsappSubmitBtn.innerHTML = '<i class="fas fa-check"></i> <span>Opened WhatsApp!</span>';
            window.setTimeout(() => {
                whatsappSubmitBtn.innerHTML = whatsappOriginalHTML;
            }, 3000);
        }
        setFormStatus('WhatsApp opened with your details ready to send.');
    });
}

// 1-Click Copy Email button
document.querySelectorAll('.copy-email-btn').forEach((btn) => {
    const originalHTML = btn.innerHTML;
    btn.addEventListener('click', async () => {
        const email = btn.getAttribute('data-copy-email') || 'malik.usman.va@gmail.com';
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(email);
            } else {
                const tempInput = document.createElement('textarea');
                tempInput.value = email;
                tempInput.style.position = 'fixed';
                tempInput.style.opacity = '0';
                document.body.appendChild(tempInput);
                tempInput.select();
                document.execCommand('copy');
                tempInput.remove();
            }
            btn.classList.add('is-copied');
            btn.innerHTML = '<i class="fas fa-check"></i> <span>Copied!</span>';
            window.setTimeout(() => {
                btn.classList.remove('is-copied');
                btn.innerHTML = originalHTML;
            }, 2200);
        } catch (err) {
            console.error('Copy failed:', err);
        }
    });
});

// Mobile navigation drawer handling
const mobileNavToggle = document.querySelector('.mobile-nav-toggle');
const mobileNavClose = document.querySelector('.mobile-nav-close');
const mobileNavMenu = document.querySelector('.mobile-nav-menu');
const mobileNavBackdrop = document.querySelector('.mobile-nav-backdrop');
const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');

const openMobileMenu = () => {
    if (!mobileNavMenu) return;
    mobileNavMenu.classList.add('is-open');
    if (mobileNavBackdrop) mobileNavBackdrop.classList.add('is-open');
    if (mobileNavToggle) {
        mobileNavToggle.classList.add('is-active');
        mobileNavToggle.setAttribute('aria-expanded', 'true');
    }
    mobileNavMenu.setAttribute('aria-hidden', 'false');
    document.body.classList.add('menu-locked');
    if (floatingWhatsApp) floatingWhatsApp.classList.add('is-hidden');
};

const closeMobileMenu = (restoreFocus = false) => {
    if (!mobileNavMenu) return;
    mobileNavMenu.classList.remove('is-open');
    if (mobileNavBackdrop) mobileNavBackdrop.classList.remove('is-open');
    if (mobileNavToggle) {
        mobileNavToggle.classList.remove('is-active');
        mobileNavToggle.setAttribute('aria-expanded', 'false');
        if (restoreFocus) mobileNavToggle.focus();
    }
    mobileNavMenu.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('menu-locked');
    if (floatingWhatsApp && !isContactInView) floatingWhatsApp.classList.remove('is-hidden');
};

let isContactInView = false;

if (mobileNavToggle) {
    mobileNavToggle.addEventListener('click', () => {
        const isOpen = mobileNavMenu.classList.contains('is-open');
        if (isOpen) {
            closeMobileMenu();
        } else {
            openMobileMenu();
        }
    });
}

if (mobileNavClose) {
    mobileNavClose.addEventListener('click', () => closeMobileMenu(true));
}

if (mobileNavBackdrop) {
    mobileNavBackdrop.addEventListener('click', () => closeMobileMenu(false));
}

mobileNavLinks.forEach((link) => {
    link.addEventListener('click', () => {
        closeMobileMenu(false);
    });
});

window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && mobileNavMenu && mobileNavMenu.classList.contains('is-open')) {
        closeMobileMenu(true);
    }
});

// Hide floating WhatsApp pill when Contact section is visible so it never overlaps the form
if (floatingWhatsApp && contactSection && 'IntersectionObserver' in window) {
    const contactObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            isContactInView = entry.isIntersecting;
            const menuOpen = mobileNavMenu && mobileNavMenu.classList.contains('is-open');
            floatingWhatsApp.classList.toggle('is-hidden', isContactInView || menuOpen);
        });
    }, { threshold: 0.12 });
    contactObserver.observe(contactSection);
}

// Scroll-spy: highlight active section in desktop nav & mobile drawer
const allNavLinks = document.querySelectorAll('.nav-links a[href^="#"], .mobile-nav-link[href^="#"]');
const observedSections = [...document.querySelectorAll('header[id], section[id]')];

if (allNavLinks.length > 0 && observedSections.length > 0 && 'IntersectionObserver' in window) {
    const setActiveLink = (id) => {
        allNavLinks.forEach((link) => {
            const isMatch = link.getAttribute('href') === `#${id}`;
            link.classList.toggle('is-active', isMatch);
            if (isMatch) {
                link.setAttribute('aria-current', 'location');
            } else {
                link.removeAttribute('aria-current');
            }
        });
    };

    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                const targetId = entry.target.id === 'about-me' ? 'about' : entry.target.id;
                setActiveLink(targetId);
            }
        });
    }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });

    observedSections.forEach((section) => sectionObserver.observe(section));
}

// Keep footer copyright year current
const copyrightYear = document.querySelector('#copyright-year');
if (copyrightYear) {
    copyrightYear.textContent = String(Math.max(2026, new Date().getFullYear()));
}

// Scroll-triggered staggered reveals
const revealTargets = document.querySelectorAll('[data-reveal]');
if (revealTargets.length > 0) {
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
        revealTargets.forEach((el) => el.classList.add('is-revealed'));
    } else {
        const revealObserver = new IntersectionObserver((entries, observer) => {
            let staggerIndex = 0;
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const el = entry.target;
                el.style.transitionDelay = `${Math.min(staggerIndex * 70, 280)}ms`;
                el.classList.add('is-revealed');
                observer.unobserve(el);
                staggerIndex += 1;
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

        revealTargets.forEach((el) => revealObserver.observe(el));
    }
}

// Subtle cursor-tracking spotlight glow on desktop bento/tier/dashboard cards
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('[data-spotlight]').forEach((card) => {
        card.addEventListener('pointermove', (event) => {
            const rect = card.getBoundingClientRect();
            card.style.setProperty('--mouse-x', `${event.clientX - rect.left}px`);
            card.style.setProperty('--mouse-y', `${event.clientY - rect.top}px`);
        });
    });
}

// Pre-select matching service in Contact form when clicking an Engagement tier CTA
const serviceSelect = inquiryForm ? inquiryForm.querySelector('select[name="service"]') : null;
document.querySelectorAll('[data-select-service]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
        if (!serviceSelect) return;
        const desired = trigger.getAttribute('data-select-service');
        const option = [...serviceSelect.options].find((opt) => opt.textContent.trim() === desired);
        if (option) {
            serviceSelect.value = option.value;
        }
    });
});
