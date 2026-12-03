// Headshots for the 24 main characters, from the infobox of each character's page on the Office fan wiki
// (theoffice.fandom.com). They load from the wiki's own image host rather than living in this repo, the same way
// the clips play from YouTube. The initials stay underneath, so a photo that fails to load leaves them showing.
//
// key: [file path on the wiki, cache key, width, left, top]. The last three place the photo inside the round frame
// as percentages of the frame, worked out once from a face detector so every face sits at the same size and height.
const HOST = 'https://static.wikia.nocookie.net/theoffice/images/';
const FACES = {
  Andy: ['2/20/C0164512-C4C2-485C-9CB6-85B31F642090.jpeg', '20200103213101', 141.4, -25.4, -8.6],
  Angela: ['0/0b/Angela_Martin.jpg', '20170701090232', 214.1, -52.9, -15.6],
  Creed: ['2/20/2009Creed.jpg', '20170701085348', 116.5, -0.5, -6.4],
  Darryl: ['4/49/2009DarrylCroppeed.PNG', '20170701085636', 136.6, -13.7, -21.8],
  'David Wallace': ['0/0e/DavidWallace2.jpg', '20250220212720', 100.0, 0, -8.0],
  Dwight: ['c/c5/Dwight_.jpg', '20170701082424', 136.6, -19.0, 0],
  Erin: ['0/0a/ErinHannon.jpg', '20170805002853', 153.0, -26.5, -33.3],
  Gabe: ['4/46/The-office-zach-woods-0.jpg', '20111020035050', 104.2, -3.8, 0],
  Holly: ['b/b9/Holly_Season_7.jpg', '20171127004045', 100.0, 0, -4.1],
  Jan: ['b/b9/151564.jpg', '20170724042647', 273.1, -87.3, -69.6],
  Jim: ['e/e9/Character_-_JimHalpert.PNG', '20200414162003', 135.4, -35.4, 0],
  Karen: ['8/80/Bh01.jpg', '20170724044329', 160.0, -21.0, -11.0],
  Kelly: ['6/69/Kelly_Kapoor.jpg', '20170701090501', 193.2, -54.6, -5.1],
  Kevin: ['b/b2/2009Kevincropped.PNG', '20170701083657', 141.4, -18.4, -12.5],
  Meredith: ['9/90/2009Meredith.jpg', '20170701084945', 208.4, -55.4, -5.3],
  Michael: ['b/be/Character_-_MichaelScott.PNG', '20200413224550', 125.1, -16.0, 0],
  Nellie: ['1/1f/Tumblr_lzi25h0lVz1qz8vumo1_500.jpg', '20120910011346', 160.0, -32.0, -7.0],
  Oscar: ['2/25/Oscar_Martinez.jpg', '20170701085818', 101.5, -1.5, 0],
  Pam: ['6/67/Pam_Beesley.jpg', '20170701084358', 193.2, -31.0, -8.3],
  Phyllis: ['e/e6/Phyllis_Vance.jpg', '20170701090016', 247.5, -71.0, -22.1],
  Robert: ['2/24/Robert_California_1.jpg', '20120910012807', 100.6, 0, -11.7],
  Ryan: ['e/e0/Character_-_RyanHoward.PNG', '20200414174545', 134.0, -13.1, 0],
  Stanley: ['2/23/Stanley_Hudson.jpg', '20170701085445', 138.9, -26.8, -8.0],
  Toby: ['4/4a/TobyFlenderson.jpg', '20230826001012', 156.4, -25.8, -17.2],
};

export function face(key) {
  const f = FACES[key];
  if (!f) return '';
  const [path, cb, w, l, t] = f;
  const src = `${HOST}${path}/revision/latest/scale-to-width-down/400${cb ? `?cb=${cb}` : ''}`;
  // no-referrer because the wiki's host can turn away requests that name another site as the referrer.
  return `<img class="av-img" src="${src}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" style="width:${w}%;left:${l}%;top:${t}%" onload="this.classList.add('on')" onerror="this.remove()">`;
}
