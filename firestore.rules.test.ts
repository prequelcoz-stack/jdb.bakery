/**
 * Security Rules Verification Matrix for JDB Bakery and Fruits Stall.
 * Documents the 12 adversarial payload assertions matching security_spec.md.
 * Run against the Firestore Rules Emulator when @firebase/rules-unit-testing is installed.
 */

export const DIRTY_DOZEN_ASSERTIONS = [
  { id: 1, name: 'Unauthenticated create on /products/p1', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Non-admin verified user create on /products/p2', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified spoofed admin email create', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field (isFeatured: true) on create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Identity spoofing (authorUid != auth.uid)', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Client-forged createdAt timestamp', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'javascript: scheme in imageUrl', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'data:text/html XSS payload in imageUrl', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Oversized 150-char document ID poisoning', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Mutation of immutable createdAt/authorUid on update', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Value poisoning (non-string or >80-char title)', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Client privilege escalation write to /admins/{uid}', expected: 'PERMISSION_DENIED' },
] as const;
