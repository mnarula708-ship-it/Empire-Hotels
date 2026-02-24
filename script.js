/* ═══════════════════════════════════════════════════════════
   ANTI-GRAVITY PHYSICS ENGINE + INTERACTIVE FEATURES
   ═══════════════════════════════════════════════════════════ */

(function () {
    'use strict';

    // ─── CONFIG ───────────────────────────────────────────
    const GRAVITY = 0.5;
    const FRICTION = 0.98;
    const BOUNCE = 0.6;
    const MOUSE_FORCE = 8;
    const MOUSE_RADIUS = 180;

    // ─── STATE ────────────────────────────────────────────
    let gravityOn = false;
    let animationId = null;
    let mouseX = 0;
    let mouseY = 0;
    const physicsBodies = [];

    // ─── PHYSICS BODY ─────────────────────────────────────
    class PhysicsBody {
        constructor(el) {
            this.el = el;
            this.rect = el.getBoundingClientRect();
            this.x = this.rect.left + window.scrollX;
            this.y = this.rect.top + window.scrollY;
            this.w = this.rect.width;
            this.h = this.rect.height;
            this.vx = (Math.random() - 0.5) * 4;
            this.vy = 0;
            this.rotation = 0;
            this.angularVel = (Math.random() - 0.5) * 2;
            this.active = false;
            this.dragging = false;
        }

        /** Store original position so we can restore later */
        saveOrigin() {
            this.originX = this.rect.left;
            this.originY = this.rect.top;
        }

        /** Activate physics on this body */
        activate() {
            if (this.active) return;
            this.active = true;
            const rect = this.el.getBoundingClientRect();
            this.x = rect.left;
            this.y = rect.top;
            this.w = rect.width;
            this.h = rect.height;
            this.el.classList.add('physics-active');
            this.el.style.width = this.w + 'px';
            this.el.style.height = this.h + 'px';
            this.saveOrigin();
        }

        /** Deactivate and return element to DOM flow */
        deactivate() {
            if (!this.active) return;
            this.active = false;
            this.el.classList.remove('physics-active');
            this.el.style.cssText = '';
            this.vx = 0;
            this.vy = 0;
            this.rotation = 0;
            this.angularVel = 0;
        }

        /** Update position each physics frame */
        update() {
            if (!this.active || this.dragging) return;

            const vw = window.innerWidth;
            const vh = window.innerHeight;

            // Apply gravity
            this.vy += GRAVITY;

            // Mouse repulsion
            const cx = this.x + this.w / 2;
            const cy = this.y + this.h / 2;
            const dx = cx - mouseX;
            const dy = cy - mouseY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < MOUSE_RADIUS && dist > 0) {
                const force = (MOUSE_RADIUS - dist) / MOUSE_RADIUS * MOUSE_FORCE;
                this.vx += (dx / dist) * force;
                this.vy += (dy / dist) * force;
            }

            // Apply friction
            this.vx *= FRICTION;
            this.vy *= FRICTION;

            // Move
            this.x += this.vx;
            this.y += this.vy;

            // Rotate
            this.angularVel *= 0.98;
            this.rotation += this.angularVel;

            // Boundary collisions
            if (this.x < 0) { this.x = 0; this.vx *= -BOUNCE; this.angularVel += this.vy * 0.02; }
            if (this.x + this.w > vw) { this.x = vw - this.w; this.vx *= -BOUNCE; this.angularVel -= this.vy * 0.02; }
            if (this.y < 0) { this.y = 0; this.vy *= -BOUNCE; }
            if (this.y + this.h > vh) {
                this.y = vh - this.h;
                this.vy *= -BOUNCE;
                this.angularVel *= 0.9;
                // Stop tiny bounces
                if (Math.abs(this.vy) < 1) this.vy = 0;
            }

            // Apply transform
            this.el.style.left = this.x + 'px';
            this.el.style.top = this.y + 'px';
            this.el.style.transform = `rotate(${this.rotation}deg)`;
        }
    }

    // ─── INIT PHYSICS BODIES ──────────────────────────────
    function initPhysicsBodies() {
        document.querySelectorAll('[data-physics="true"]').forEach(el => {
            const body = new PhysicsBody(el);
            physicsBodies.push(body);

            // Click-to-fall: activate individual element
            el.addEventListener('click', (e) => {
                if (!gravityOn) return;
                e.preventDefault();
                e.stopPropagation();
                body.activate();
                body.vy = -8; // small upward pop on click
                body.vx = (Math.random() - 0.5) * 10;
            });

            // Drag support
            el.addEventListener('mousedown', (e) => {
                if (!body.active) return;
                body.dragging = true;
                const offsetX = e.clientX - body.x;
                const offsetY = e.clientY - body.y;

                function onMove(ev) {
                    body.x = ev.clientX - offsetX;
                    body.y = ev.clientY - offsetY;
                    body.el.style.left = body.x + 'px';
                    body.el.style.top = body.y + 'px';
                    body.vx = 0;
                    body.vy = 0;
                }

                function onUp(ev) {
                    body.dragging = false;
                    body.vx = (Math.random() - 0.5) * 6;
                    body.vy = -3;
                    window.removeEventListener('mousemove', onMove);
                    window.removeEventListener('mouseup', onUp);
                }

                window.addEventListener('mousemove', onMove);
                window.addEventListener('mouseup', onUp);
            });
        });
    }

    // ─── PHYSICS LOOP ─────────────────────────────────────
    function physicsLoop() {
        physicsBodies.forEach(b => b.update());
        animationId = requestAnimationFrame(physicsLoop);
    }

    function startPhysics() {
        if (animationId) return;
        physicsLoop();
    }

    function stopPhysics() {
        if (animationId) {
            cancelAnimationFrame(animationId);
            animationId = null;
        }
    }

    // ─── GRAVITY TOGGLE ───────────────────────────────────
    function setupGravityToggle() {
        const btn = document.getElementById('gravity-toggle');
        const label = btn.querySelector('.toggle-label');

        btn.addEventListener('click', () => {
            gravityOn = !gravityOn;

            if (gravityOn) {
                btn.classList.add('active');
                label.textContent = 'Gravity: OFF (Click elements!)';
                // Activate all physics bodies
                physicsBodies.forEach(b => b.activate());
                startPhysics();
            } else {
                btn.classList.remove('active');
                label.textContent = 'Gravity: ON';
                stopPhysics();
                // Return all elements to their original positions
                physicsBodies.forEach(b => b.deactivate());
            }
        });
    }

    // ─── MOUSE TRACKING ──────────────────────────────────
    document.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
    });

    // ─── HERO PARTICLES ──────────────────────────────────
    function createParticles() {
        const container = document.getElementById('hero-particles');
        if (!container) return;
        const count = 40;
        for (let i = 0; i < count; i++) {
            const p = document.createElement('div');
            p.style.cssText = `
                position: absolute;
                width: ${Math.random() * 4 + 1}px;
                height: ${Math.random() * 4 + 1}px;
                background: rgba(212, 175, 55, ${Math.random() * 0.3 + 0.1});
                border-radius: 50%;
                left: ${Math.random() * 100}%;
                top: ${Math.random() * 100}%;
                animation: float ${Math.random() * 4 + 3}s ease-in-out infinite;
                animation-delay: ${Math.random() * 3}s;
                pointer-events: none;
            `;
            container.appendChild(p);
        }
    }

    // ─── SCROLL REVEAL ────────────────────────────────────
    function setupScrollReveal() {
        // Add .reveal class to all section cards
        const revealTargets = document.querySelectorAll(
            '.success-card, .metric-card, .pillar-card, .strategy-card, .counter-card, .progress-item'
        );
        revealTargets.forEach((el, i) => {
            el.classList.add('reveal');
            el.style.transitionDelay = `${(i % 5) * 0.1}s`;
        });

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                }
            });
        }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

        revealTargets.forEach(el => observer.observe(el));
    }

    // ─── ANIMATED COUNTERS ────────────────────────────────
    function setupCounters() {
        const counters = document.querySelectorAll('.metric-value, .counter-value');
        let animated = new Set();

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting && !animated.has(entry.target)) {
                    animated.add(entry.target);
                    animateCounter(entry.target);
                }
            });
        }, { threshold: 0.5 });

        counters.forEach(el => observer.observe(el));
    }

    function animateCounter(el) {
        const target = parseInt(el.getAttribute('data-target'), 10);
        const duration = 2000;
        const start = performance.now();

        function tick(now) {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            // Ease-out quad
            const eased = 1 - (1 - progress) * (1 - progress);
            el.textContent = Math.floor(eased * target);
            if (progress < 1) requestAnimationFrame(tick);
            else el.textContent = target;
        }

        requestAnimationFrame(tick);
    }

    // ─── PROGRESS BAR ANIMATION ───────────────────────────
    function setupProgressBars() {
        const fills = document.querySelectorAll('.progress-fill');

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const target = entry.target.getAttribute('data-width');
                    entry.target.style.width = target + '%';
                }
            });
        }, { threshold: 0.3 });

        fills.forEach(el => observer.observe(el));
    }

    // ─── COUNTER RING ANIMATION ───────────────────────────
    function setupCounterRings() {
        const rings = document.querySelectorAll('.counter-ring-fill');
        const circumference = 2 * Math.PI * 54; // r=54

        rings.forEach(ring => {
            ring.style.strokeDasharray = circumference;
            ring.style.strokeDashoffset = circumference;
        });

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const ring = entry.target;
                    const percent = parseInt(ring.getAttribute('data-percent'), 10);
                    const offset = circumference - (circumference * percent / 100);
                    ring.style.strokeDashoffset = offset;
                }
            });
        }, { threshold: 0.5 });

        rings.forEach(el => observer.observe(el));
    }

    // ─── SMOOTH SCROLL ────────────────────────────────────
    function setupSmoothScroll() {
        document.querySelectorAll('a[href^="#"]').forEach(link => {
            link.addEventListener('click', (e) => {
                if (gravityOn) return; // Don't scroll in physics mode
                const target = document.querySelector(link.getAttribute('href'));
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
        });
    }

    // ─── NAV SCROLL EFFECT ────────────────────────────────
    function setupNavScroll() {
        const nav = document.getElementById('main-nav');
        window.addEventListener('scroll', () => {
            if (window.scrollY > 80) {
                nav.style.background = 'rgba(10, 10, 10, 0.95)';
                nav.style.padding = '10px 32px';
            } else {
                nav.style.background = 'rgba(10, 10, 10, 0.8)';
                nav.style.padding = '16px 32px';
            }
        });
    }

    // ─── BOOT ─────────────────────────────────────────────
    document.addEventListener('DOMContentLoaded', () => {
        createParticles();
        initPhysicsBodies();
        setupGravityToggle();
        setupScrollReveal();
        setupCounters();
        setupProgressBars();
        setupCounterRings();
        setupSmoothScroll();
        setupNavScroll();
    });
})();
