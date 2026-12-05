// Migrated from Phase 1 src/data/mockData.ts: the same people with the same
// ids, so every seeded game (organiserId) and signup (playerId) still points
// at the right user. There are no passwords here — the seed script hashes
// SEED_PASSWORD with bcrypt for each user.
function person(_id, name, preferredSports, phone) {
  const email = name.toLowerCase().replace(/\s+/g, '.') + '@lau.edu'
  return { _id, name, email, phone, preferredSports }
}

export const seedUsers = [
  person('u1', 'Christian Nehman', ['Football', 'Padel'], '+961 70 112 340'),
  person('u2', 'Kevin Assi', ['Football', 'Basketball'], '+961 71 220 418'),
  person('u3', 'Keven Abi Frem', ['Football'], '+961 76 381 905'),
  person('u4', 'Francois Seif', ['Football', 'Basketball'], '+961 03 447 120'),
  person('u5', 'Maya Saad', ['Football'], '+961 70 903 551'),
  person('u6', 'Bilal Itani', ['Football', 'Basketball'], '+961 71 665 027'),
  person('u7', 'William Chamoun', ['Basketball'], '+961 81 210 774'),
  person('u8', 'Georges Fares', ['Football'], '+961 76 054 382'),
  person('u9', 'Elie Khoury', ['Football', 'Padel'], '+961 70 731 609'),
  person('u10', 'Nour Barakat', ['Basketball', 'Padel'], '+961 03 812 436'),
  person('u11', 'Marc Hebbo', ['Football'], '+961 71 349 288'),
  person('u12', 'Andrew Wehbe', ['Football', 'Basketball'], '+961 81 477 913'),
  person('u13', 'Hana Ali', ['Padel', 'Football'], '+961 76 590 142'),
  person('u14', 'Owen Nammour', ['Football'], '+961 70 268 735'),
  person('u15', 'Lea Mansour', ['Padel'], '+961 71 935 604'),
  person('u16', 'Rami Haddad', ['Football', 'Padel'], '+961 03 126 859'),
  person('u17', 'Joe Saliba', ['Basketball'], '+961 76 708 213'),
  person('u18', 'Tony Karam', ['Football', 'Padel'], '+961 81 359 670'),
  person('u19', 'Demo Player', ['Football', 'Basketball'], '+961 70 000 000'),
]
