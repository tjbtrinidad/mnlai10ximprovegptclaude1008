// MNL-AI Website JavaScript
(function() {
    'use strict';

    // State
    let isLoading = true;
    let formSubmitting = false;
    const rateLimit = new Map();

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    function init() {
        setupNavigation();
        setupRevealAnimations();
        setupFAQ();
        setupContactForm();
        setupROICalculator();
        setupPersonaToggle();
        setupScrollToTop();
        setupFloatingCTA();
        
        // Remove loading state
        setTimeout(() => {
            isLoading = false;
            document.body.classList.add('loaded');
        }, 100);
    }

    // Navigation
    function setupNavigation() {
        const navToggle = document.getElementById('nav-toggle');
        const nav = document.getElementById('nav');
        const navLinks = nav.querySelectorAll('.nav-link');
        
        if (!navToggle || !nav) return;

        // Toggle mobile menu
        navToggle.addEventListener('click', () => {
            nav.classList.toggle('active');
            navToggle.classList.toggle('active');
            document.body.style.overflow = nav.classList.contains('active') ? 'hidden' : '';
        });

        // Close menu on link click
        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                nav.classList.remove('active');
                navToggle.classList.remove('active');
                document.body.style.overflow = '';
            });
        });

        // Close menu on outside click
        document.addEventListener('click', (e) => {
            if (!nav.contains(e.target) && !navToggle.contains(e.target)) {
                nav.classList.remove('active');
                navToggle.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }

    // Reveal animations with IntersectionObserver
    function setupRevealAnimations() {
        // Skip animations if user prefers reduced motion
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            document.querySelectorAll('[data-reveal]').forEach(el => {
                el.classList.add('revealed');
            });
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('revealed');
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        });

        document.querySelectorAll('[data-reveal]').forEach(el => {
            observer.observe(el);
        });
    }

    // FAQ functionality
    function setupFAQ() {
        const faqItems = document.querySelectorAll('.faq-item');
        
        faqItems.forEach(item => {
            const question = item.querySelector('.faq-question');
            const answer = item.querySelector('.faq-answer');
            
            question.addEventListener('click', () => {
                const isActive = item.classList.contains('active');
                
                // Close all other items
                faqItems.forEach(otherItem => {
                    if (otherItem !== item) {
                        otherItem.classList.remove('active');
                    }
                });
                
                // Toggle current item
                item.classList.toggle('active', !isActive);
            });
        });
    }

    // Contact form with validation and rate limiting
    function setupContactForm() {
        const form = document.getElementById('contact-form');
        const status = document.getElementById('form-status');
        
        if (!form || !status) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            if (formSubmitting) return;

            // Basic rate limiting (client-side)
            const now = Date.now();
            const lastSubmit = rateLimit.get('form');
            if (lastSubmit && now - lastSubmit < 60000) {
                showFormStatus('Please wait before submitting again.', 'error');
                return;
            }

            const formData = new FormData(form);
            const data = Object.fromEntries(formData.entries());

            // Honeypot check
            if (data.website) {
                showFormStatus('Spam detected.', 'error');
                return;
            }

            // Validation
            if (!data.name || !data.email || !data.message) {
                showFormStatus('Please fill in all required fields.', 'error');
                return;
            }

            if (!isValidEmail(data.email)) {
                showFormStatus('Please enter a valid email address.', 'error');
                return;
            }

            try {
                formSubmitting = true;
                updateSubmitButton(true);

                const response = await fetch('/api/lead', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(data)
                });

                const result = await response.json();

                if (result.ok) {
                    showFormStatus('Message sent successfully! We\'ll reply within 2 hours.', 'success');
                    form.reset();
                    rateLimit.set('form', now);
                } else {
                    throw new Error(result.error || 'Failed to send message');
                }
            } catch (error) {
                console.error('Form submission error:', error);
                showFormStatus('Sorry, something went wrong. Please try again.', 'error');
            } finally {
                formSubmitting = false;
                updateSubmitButton(false);
            }
        });

        function showFormStatus(message, type) {
            status.textContent = message;
            status.className = `form-status ${type}`;
            status.style.display = 'block';
            
            if (type === 'success') {
                setTimeout(() => {
                    status.style.display = 'none';
                }, 5000);
            }
        }

        function updateSubmitButton(loading) {
            const button = form.querySelector('button[type="submit"]');
            if (loading) {
                button.textContent = 'Sending...';
                button.disabled = true;
            } else {
                button.textContent = 'Send My Request';
                button.disabled = false;
            }
        }

        function isValidEmail(email) {
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        }
    }

    // ROI Calculator
    function setupROICalculator() {
        const leadsInput = document.getElementById('leads-month');
        const closeRateInput = document.getElementById('close-rate');
        const avgSaleInput = document.getElementById('avg-sale');
        const currentRevenue = document.getElementById('current-revenue');
        const projectedRevenue = document.getElementById('projected-revenue');
        const revenueBoost = document.getElementById('revenue-boost');

        if (!leadsInput || !closeRateInput || !avgSaleInput) return;

        function calculateROI() {
            const leads = parseInt(leadsInput.value) || 0;
            const closeRate = parseInt(closeRateInput.value) || 0;
            const avgSale = parseInt(avgSaleInput.value) || 0;

            const currentMonthly = leads * (closeRate / 100) * avgSale;
            const projectedMonthly = leads * 1.5 * (closeRate / 100) * avgSale; // 50% more qualified leads
            const boost = projectedMonthly - currentMonthly;

            if (currentRevenue) currentRevenue.textContent = formatCurrency(currentMonthly);
            if (projectedRevenue) projectedRevenue.textContent = formatCurrency(projectedMonthly);
            if (revenueBoost) revenueBoost.textContent = formatCurrency(boost);
        }

        function formatCurrency(amount) {
            return '₱' + amount.toLocaleString('en-PH');
        }

        // Calculate on input change
        [leadsInput, closeRateInput, avgSaleInput].forEach(input => {
            input.addEventListener('input', calculateROI);
        });

        // Initial calculation
        calculateROI();
    }

    // Persona toggle for automations
    function setupPersonaToggle() {
        const personaBtns = document.querySelectorAll('.persona-btn');
        const automationsContent = document.getElementById('automations-content');

        if (!automationsContent) return;

        const automationData = {
            'real-estate': [
                {
                    title: 'Property Lead Capture',
                    steps: ['Website inquiry', 'Google Sheets', 'AI qualification', 'Auto-email'],
                    result: '3x more qualified property viewings'
                },
                {
                    title: 'Client Follow-up System',
                    steps: ['Viewing completed', 'CRM update', 'Schedule reminder', 'Personal SMS'],
                    result: '50% higher closing rate'
                },
                {
                    title: 'Market Update Broadcast',
                    steps: ['Price changes', 'AI analysis', 'Client matching', 'WhatsApp alert'],
                    result: 'Faster property matching'
                }
            ],
            'financial': [
                {
                    title: 'Insurance Lead Qualification',
                    steps: ['Messenger inquiry', 'Risk assessment', 'Policy matching', 'Appointment booking'],
                    result: '60% more qualified consultations'
                },
                {
                    title: 'Client Onboarding Flow',
                    steps: ['Application submitted', 'Document verification', 'Compliance check', 'Welcome email'],
                    result: '80% faster processing time'
                },
                {
                    title: 'Policy Renewal Alerts',
                    steps: ['Policy expiry check', 'Client segmentation', 'Personalized reminder', 'Auto-schedule call'],
                    result: '90% renewal rate improvement'
                }
            ],
            'online-seller': [
                {
                    title: 'Order Processing Flow',
                    steps: ['Payment received', 'Inventory check', 'Shipping label', 'Customer notification'],
                    result: '95% faster order fulfillment'
                },
                {
                    title: 'Customer Support Bot',
                    steps: ['Customer inquiry', 'Intent recognition', 'Answer lookup', 'Human handoff'],
                    result: '70% reduction in support tickets'
                },
                {
                    title: 'Inventory Management',
                    steps: ['Stock level check', 'Supplier notification', 'Reorder trigger', 'Manager alert'],
                    result: 'Zero stockouts achieved'
                }
            ]
        };

        personaBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                // Update active state
                personaBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // Update content
                const persona = btn.dataset.persona;
                const automations = automationData[persona];
                
                if (automations) {
                    updateAutomationsContent(automations);
                }
            });
        });

        function updateAutomationsContent(automations) {
            automationsContent.innerHTML = automations.map(automation => `
                <div class="automation-card" data-reveal>
                    <h3>${automation.title}</h3>
                    <div class="automation-steps">
                        ${automation.steps.map((step, index) => 
                            `<span class="step">${step}</span>${index < automation.steps.length - 1 ? '<span class="step-arrow">→</span>' : ''}`
                        ).join('')}
                    </div>
                    <p class="automation-result">${automation.result}</p>
                </div>
            `).join('');

            // Re-setup reveal animations for new content
            if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                const newElements = automationsContent.querySelectorAll('[data-reveal]');
                const observer = new IntersectionObserver((entries) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            entry.target.classList.add('revealed');
                            observer.unobserve(entry.target);
                        }
                    });
                }, { threshold: 0.1 });

                newElements.forEach(el => observer.observe(el));
            } else {
                automationsContent.querySelectorAll('[data-reveal]').forEach(el => {
                    el.classList.add('revealed');
                });
            }
        }
    }

    // Scroll to top functionality
    function setupScrollToTop() {
        const backToTop = document.getElementById('back-to-top');
        
        if (!backToTop) return;

        backToTop.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });

        // Show/hide based on scroll position
        window.addEventListener('scroll', () => {
            if (window.pageYOffset > 500) {
                backToTop.style.opacity = '1';
            } else {
                backToTop.style.opacity = '0.6';
            }
        });
    }

    // Floating CTA for mobile
    function setupFloatingCTA() {
        const floatingCTA = document.getElementById('floating-cta');
        const hero = document.getElementById('hero');
        
        if (!floatingCTA || !hero) return;

        function toggleFloatingCTA() {
            const heroBottom = hero.offsetTop + hero.offsetHeight;
            const scrollTop = window.pageYOffset;
            
            if (scrollTop > heroBottom) {
                floatingCTA.classList.add('visible');
            } else {
                floatingCTA.classList.remove('visible');
            }
        }

        window.addEventListener('scroll', toggleFloatingCTA);
        toggleFloatingCTA(); // Initial check
    }

    // Smooth scroll for anchor links
    document.addEventListener('click', (e) => {
        const link = e.target.closest('a[href^="#"]');
        if (!link) return;

        const targetId = link.getAttribute('href').substring(1);
        const targetElement = document.getElementById(targetId);
        
        if (targetElement) {
            e.preventDefault();
            const headerOffset = 80;
            const elementPosition = targetElement.offsetTop;
            const offsetPosition = elementPosition - headerOffset;

            window.scrollTo({
                top: offsetPosition,
                behavior: 'smooth'
            });
        }
    });

    // Accessibility enhancements
    document.addEventListener('keydown', (e) => {
        // Escape key closes mobile menu
        if (e.key === 'Escape') {
            const nav = document.getElementById('nav');
            const navToggle = document.getElementById('nav-toggle');
            if (nav && nav.classList.contains('active')) {
                nav.classList.remove('active');
                navToggle.classList.remove('active');
                document.body.style.overflow = '';
            }
        }
    });

    // Performance optimization - debounce scroll events
    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // Error handling
    window.addEventListener('error', (e) => {
        console.error('JavaScript error:', e.error);
        // Don't break user experience for non-critical errors
    });

    // Console log for debugging
    console.log('MNL-AI website loaded successfully');
})();