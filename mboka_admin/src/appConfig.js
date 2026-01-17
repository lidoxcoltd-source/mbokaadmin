// Centralized configuration for all external URLs, emails, and contact information
// Add or update values as needed for your environment

const appConfig = {
  // Admin toggle for payment feature (dynamic)
  paymentEnabled: true,

  // API Endpoints
  paymentApiBaseUrl: 'https://payapi.selanim.com',
  paymentCompleteEndpoint: 'https://payapi.selanim.com/payments/complete-payment',

  // App URLs
  appBaseUrl: 'https://mbokashopping.online/',
  referralBaseUrl: 'https://mbokashopping.online/referral',
  privacyPolicyUrl: 'https://mbokaadmin.web.app/privacy-policy',
  termsOfServiceUrl: 'https://mbokaadmin.web.app/terms-of-service',

  // Placeholder Images
  placeholderImageBaseUrl: 'https://via.placeholder.com',
  defaultPlaceholderImage: 'https://via.placeholder.com/150',
  categoryPlaceholderImage: name => `https://via.placeholder.com/150?text=${name.replace(/\s/g, '+')}`,

  // Product Share URLs
  productShareBaseUrl: 'https://mbokashopping.online/product',

  // Contact Information
  supportEmail: 'lidoxcoltd@example.com',
  companyEmail: 'lidoxcoltd@gmail.com',
  supportPhone: '+255655900595',
  supportPhoneName: 'Mboka Huduma Kwa Wateja',
  companyPhonePlaceholder: '+XXX XXX XXXX',

  // Phone Number Defaults and Validation
  defaultCountryCode: '+255',
  phoneValidationExample: '+255712345678',

  // Firebase Auth Domain
  firebaseAuthDomain: 'mbokashopping.firebaseapp.com',

  // Current app version
  appVersion: '1.0.0+1',

  // Sample/Test Data URLs
  exampleWebsiteUrl: 'https://mbokashopping.online/',
  sampleProductImages: [
    'https://images.unsplash.com/photo-1524805444758-089113d48a6d?q=80&w=1976&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?q=80&w=1996&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1541643600914-78b084683601?q=80&w=2008&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?q=80&w=1999&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1560343090-f0409e92791a?q=80&w=1964&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1511556820780-d912e42b4980?q=80&w=1974&auto=format&fit=crop',
    'https://images.unsplash.com/photo-169552701856-6e15ed27c6a3?q=80&w=1974&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
    'https://images.unsplash.com/photo-165829706570-162817482fb6?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MzJ8fGUlMjBjb21tZXJjZXxlbnwwfHwwfHx8MA%3D%3D',
  ],
};

export default appConfig;
