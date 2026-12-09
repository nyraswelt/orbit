// Verfügbare Sprachkurse. Eine neue Sprache = ein neuer Eintrag hier
// plus ein Ordner content/sprachen/<code>/ mit lehrplan.json und den Modul-Dateien.

export const KURSE = [
  {
    code: 'pl',
    name: 'Polnisch',
    stimme: 'pl-PL',
    tastatur: 'Polnisch',
    lautschrift: [
      ['GROSS', 'diese Silbe betonen (fast immer die vorletzte)'],
      ['sch / tsch', 'hart, wie in „Schule“ und „deutsch“'],
      ["sch' / tsch' / dsch'", 'weich: Zunge weiter vorn, wie sch mit einem Hauch von j'],
      ['sh', 'summendes sch, wie das J in „Journal“'],
      ['s', 'summend, wie in „Sonne“'],
      ['ß', 'scharf, wie in „Fuß“'],
      ['z', 'wie in „Zeit“ (ts)'],
      ['y', 'dumpfes i, zwischen i und e'],
      ['w', 'deutsches w; ł klingt wie englisches w'],
      ['ong / en', 'durch die Nase gesprochen (ą, ę)']
    ]
  }
];

export function kurs(code) {
  return KURSE.find(k => k.code === code) || KURSE[0];
}
