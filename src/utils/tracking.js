/**
 * Generic Automatic URL Tracking & Promo Auto-Apply Utility
 * 
 * Automatically captures influencer referral codes, UTM campaign parameters,
 * and discount promo codes from URL search parameters. Persists tracking data
 * in localStorage and auto-applies a 15% discount promo code for referral links.
 */

const STORAGE_KEY = 'pawpeel_tracking_data';
const DEFAULT_15_PROMO = 'SAVE15';

/**
 * Parses URL parameters and initializes/persists tracking data.
 * @returns {Object} Tracking state object
 */
export function initUrlTracking() {
  if (typeof window === 'undefined') return getTrackingData();

  try {
    const params = new URLSearchParams(window.location.search);

    // 1. Capture Referral Source (e.g. ?ref=sarah, ?influencer=jake, ?affiliate=alex)
    const rawRef = 
      params.get('ref') || 
      params.get('influencer') || 
      params.get('affiliate') || 
      params.get('via') || 
      params.get('r') || 
      params.get('by') || 
      params.get('src');

    // 2. Capture UTM Parameters
    const utmSource = params.get('utm_source');
    const utmMedium = params.get('utm_medium');
    const utmCampaign = params.get('utm_campaign');
    const utmContent = params.get('utm_content');
    const utmTerm = params.get('utm_term');

    const hasUtm = utmSource || utmMedium || utmCampaign;

    // 3. Capture Explicit Promo / Code Parameter (e.g. ?promo=SPECIAL15, ?code=SARAH15, ?discount=15)
    const rawPromo = 
      params.get('promo') || 
      params.get('code') || 
      params.get('discount') || 
      params.get('coupon');

    // Load existing stored data if any
    const existing = getTrackingData();
    let updatedData = { ...existing };
    let newlyAppliedPromo = false;
    let newlyTrackedReferral = false;

    // Update referral source if present in URL
    if (rawRef) {
      const cleanRef = rawRef.trim().toLowerCase();
      if (updatedData.referralSource !== cleanRef) {
        updatedData.referralSource = cleanRef;
        newlyTrackedReferral = true;
      }
    } else if (hasUtm && utmCampaign) {
      const cleanCampaign = utmCampaign.trim().toLowerCase();
      if (!updatedData.referralSource) {
        updatedData.referralSource = cleanCampaign;
      }
    }

    // Save UTM details
    if (hasUtm) {
      updatedData.utmData = {
        utm_source: utmSource || updatedData.utmData?.utm_source || '',
        utm_medium: utmMedium || updatedData.utmData?.utm_medium || '',
        utm_campaign: utmCampaign || updatedData.utmData?.utm_campaign || '',
        utm_content: utmContent || updatedData.utmData?.utm_content || '',
        utm_term: utmTerm || updatedData.utmData?.utm_term || ''
      };
    }

    // Handle Promo Auto-Applying
    let promoToApply = null;

    if (rawPromo) {
      const formatted = rawPromo.trim().toUpperCase();
      // If user passed numbers like '15' or '0.15' or '15%'
      if (formatted === '15' || formatted === '15%' || formatted === '0.15') {
        promoToApply = DEFAULT_15_PROMO;
      } else {
        promoToApply = formatted;
      }
    } else if (rawRef || (hasUtm && utmSource === 'instagram')) {
      // Automatic 15% discount for any referral or Instagram link without explicit code!
      // If the referral name already looks like a code (e.g., SARAH15), use it, otherwise use SAVE15 or [REF]15
      const cleanRefUpper = (rawRef || utmCampaign || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleanRefUpper && cleanRefUpper.endsWith('15')) {
        promoToApply = cleanRefUpper;
      } else if (cleanRefUpper) {
        promoToApply = `${cleanRefUpper}15`;
      } else {
        promoToApply = DEFAULT_15_PROMO;
      }
    }

    if (promoToApply && updatedData.appliedPromo !== promoToApply) {
      updatedData.appliedPromo = promoToApply;
      newlyAppliedPromo = true;
    }

    if (newlyTrackedReferral || newlyAppliedPromo || hasUtm) {
      updatedData.lastUpdated = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedData));
    }

    return {
      ...updatedData,
      newlyAppliedPromo,
      newlyTrackedReferral
    };
  } catch (err) {
    console.error('Error initializing URL tracking:', err);
    return getTrackingData();
  }
}

/**
 * Retrieves persisted tracking data from localStorage.
 */
export function getTrackingData() {
  if (typeof window === 'undefined') {
    return { referralSource: null, appliedPromo: null, utmData: {} };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { referralSource: null, appliedPromo: null, utmData: {} };
    return JSON.parse(raw) || { referralSource: null, appliedPromo: null, utmData: {} };
  } catch (e) {
    return { referralSource: null, appliedPromo: null, utmData: {} };
  }
}

/**
 * Evaluates the discount percentage for a given promo code.
 * @param {string} code - The promo code to evaluate
 * @returns {number} Discount rate between 0 and 1 (e.g. 0.15 for 15% off)
 */
export function getPromoDiscountRate(code) {
  if (!code) return 0;
  const upper = code.trim().toUpperCase();

  // Test promo code (handled specially as flat rate in checkout)
  if (upper === 'PAWTEST') return 1.0;

  // 15% promo codes (e.g. SAVE15, INFLUENCER15, PAW15, IG15, any code ending in 15)
  if (
    upper === 'SAVE15' || 
    upper === 'INFLUENCER15' || 
    upper === 'WELCOME15' || 
    upper === 'PAW15' || 
    upper === 'IG15' || 
    upper.endsWith('15') ||
    upper.includes('15')
  ) {
    return 0.15;
  }

  // Generic support for 10%, 20%, 25%, 30% codes
  if (upper.endsWith('10') || upper.includes('10')) return 0.10;
  if (upper.endsWith('20') || upper.includes('20')) return 0.20;
  if (upper.endsWith('25') || upper.includes('25')) return 0.25;
  if (upper.endsWith('30') || upper.includes('30')) return 0.30;

  // Default fallback for any other custom active referral promo code
  return 0.15;
}
