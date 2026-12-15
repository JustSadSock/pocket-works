// QA-only: use the visible navigation, never click hidden duplicate controls.
export async function openCampaignNavigation(page,section,press){
 const realm=section==='realm',header=page.locator(realm?'#approved-mobile-realm':'#approved-system'),popup=page.locator(realm?'#approved-popup-realm [data-act="tab"][data-value="realm"]':'#approved-popup-system [data-act="menu"]');
 if(await header.isVisible()){
  if(!await popup.isVisible())await press(header);
  await press(popup);return;
 }
 const legacy=page.locator(realm?'#dock [data-act="tab"][data-value="realm"]:visible':'#hud button[data-act="menu"][aria-label="Меню"]:visible');
 await press(legacy.first());
}
export async function openSettlementLedger(page,press){
 const card=page.locator('#panel :is(.settlement-overview,.settlement-overview-desktop) [data-act="citypage"][data-value="economy"]:visible').first();
 if(await card.isVisible()){await press(card);await press(page.locator('#panel .city-tabs [data-act="citypage"][data-value="ledger"]:visible').first());}
}
