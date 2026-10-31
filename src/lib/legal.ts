/**
 * Contact details shown in the legal pages. The site owner sets them at deploy time
 * (GDPR requires the controller's identity and contact details); nothing is made up here.
 */
export const contactEmail = () => process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;
export const operatorName = () => process.env.NEXT_PUBLIC_OPERATOR_NAME?.trim() || null;
