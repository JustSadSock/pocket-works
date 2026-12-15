// QA-only adapter: use the visible campaign control in the stock interface.
export async function openCampaignNavigation(page, section, press) {
 const header=page.locator(section==='realm'?'#approved-mobile-realm':'#approved-system');
 if(await header.isVisible()){
  await press(header);
  await press(page.locator(section==='realm'
    ? '#approved-popup-realm [data-act="tab"][data-value="realm"]'
    : '#approved-popup-system [data-act="menu"]'));
 }else{
  await press(page.locator(section==='realm'
    ? '#dock [data-act="tab"][data-value="realm"]'
    : '#hud button[data-act="menu"][aria-label="Меню"]'));
 }
}
