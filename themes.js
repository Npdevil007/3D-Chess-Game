// Colours are shared between the WebGL/software and accessible flat boards.
export const THEMES=Object.freeze({
  classic:{label:'Classic walnut',light:'d5ae7a',dark:'76523d',base:'3e2920',trim:'a37c4c',frame:'452c20',foot:'1c1917',white:'eee0c3',black:'303639',accent:'e3d37a',selected:'c2a44f',lastLight:'cfb567',lastDark:'9a793b',hoverLight:'ead0a0',hoverDark:'90684b',labelColor:'e8cca3',stage:'455047',grain:1},
  marble:{label:'Marble & gold',light:'e3e3d7',dark:'707a87',base:'363f49',trim:'cfae6e',frame:'56606b',foot:'252a31',white:'f5ecda',black:'31363d',accent:'efd270',selected:'c3a653',lastLight:'dfc97f',lastDark:'a09161',hoverLight:'f6f3e7',hoverDark:'8d99a4',labelColor:'f4e9ce',stage:'465461',grain:.15},
  jade:{label:'Jade garden',light:'d5d9b9',dark:'4f7967',base:'243d31',trim:'b09c66',frame:'325243',foot:'172b25',white:'f4e9c7',black:'253d35',accent:'e5d77b',selected:'c2bc5c',lastLight:'d8cc82',lastDark:'827e44',hoverLight:'ebeed4',hoverDark:'6b997f',labelColor:'f2ebcb',stage:'416758',grain:.5},
  midnight:{label:'Midnight blue',light:'b8cde2',dark:'38567e',base:'1b2b49',trim:'7397c0',frame:'294267',foot:'101a2b',white:'e8f4ff',black:'18243b',accent:'91e4f2',selected:'5ba9c1',lastLight:'91cbd1',lastDark:'517e98',hoverLight:'d4e7f7',hoverDark:'577aaa',labelColor:'d9e8ff',stage:'384f70',grain:.1}
});
export const themeFor=id=>THEMES[id]||THEMES.classic;
