import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export function readRoutes() {
  const routes = readFileSync(new URL('./routes.txt',import.meta.url),'utf8').trim().split(/\r?\n/);
  assert.equal(routes.length,10);
  return routes;
}

// A change to the main route must not silently turn a test of a detour
// into another main-route replay. Only replace whole, unambiguous actions.
export function reroute(route, ...edits) {
  let line = ' ' + route + ' ';
  for (const [before,after] of edits) {
    const key = ' ' + before + ' ';
    const index = line.indexOf(key);
    assert.ok(index>=0, 'Missing route segment: ' + before);
    assert.equal(index,line.lastIndexOf(key), 'Ambiguous route segment: ' + before);
    line = line.slice(0,index) + ' ' + after + ' ' + line.slice(index+key.length);
  }
  assert.notEqual(line.trim(),route, 'Unchanged detour');
  return line.trim();
}

export function browserRoutes(detours, reverse) {
  const routes = readRoutes();
  if (detours) {
    routes[0] = reroute(routes[0],
      ['#corner_arm #corner_arm plate1', 'west_s start -corner_arm -corner_arm arm_c west_app plate1']);
    routes[1] = '#dual_slider:upper -dual_slider:upper slide_low #dual_slider:upper -dual_slider low_w ' + routes[1];
    routes[2] = 'arm_tip -palace_arm north_b arm_tip #palace_arm start ' + routes[2];
    routes[0] = reroute(routes[0],
      ['plate2 summit_lift_top', 'plate2 #summit_lift db_tile plate2 -summit_lift summit_lift_top']);
    routes[1] = reroute(routes[1],
      ['-dual_slider act_portal', '-dual_slider slide_high #upper_arm sanc_1 slide_high -upper_arm act_portal']);
    routes[2] = reroute(routes[2],
      ['prism_btn', 'prism_btn p1 prism_btn p1 prism_btn'],
      ['north_lift_top', 'north_b #north_lift sum_db north_b -north_lift north_lift_top']);
    // Revisit the tips where a half-turn used to carry the rider past the hub.
    routes[3] = 'entry_opt #lift_a @1 -lift_a lift_a_top entry_opt ' + routes[3];
    routes[3] = reroute(routes[3],
      ['#top_arm t1', '#top_arm top_w top_c t1'],
      ['clutch_tile lift_a_top @1 m3 @0 #lift_b', 'clutch_tile #lift_b belf_1 @1 lift_b_top lift_a_top m3 lift_a_top m3 @0 -lift_b #lift_b']);
    routes[4] = reroute(routes[4], ['gb_c', 'gb_c #gear_b -gear_b']);
    routes[5] = reroute(routes[5],
      ['#east_shuttle sh_e', '#east_shuttle sh_e hold_plate sh_e'],
      ['west5', 'west5 #rook_pillar -rook_pillar']);
    routes[6] = reroute(routes[6],
      ['#west_wall', '#west_wall -west_wall #west_wall'],
      ['act2_portal a3_center_n', 'act2_portal a3_court_e a3_court_w a3_center_n'],
      ['sw_corner -west_wing2 north_terrace', 'sw_corner s_batt_0 #totem2_ferry:1 #totem2_ferry:2 -west_wing2 north_terrace #totem2_ferry:1 #totem2_ferry:3'],
      ['-a3_west_wing #totem3_ferry:0 #totem3_ferry:2 -a3_east_wing', '#totem3_ferry:0 #totem3_ferry:2 -a3_east_wing #totem3_ferry:0 #totem3_ferry:1 -a3_west_wing']);
    routes[7] = reroute(routes[7],
      ['#tower_latch -float_barge core_seal', '#tower_latch quay_5 -float_barge dry_3 #float_barge -float_barge core_seal'],
      ['high_seal #gate_mid', 'high_seal -gate_bridge #gate_bridge #gate_mid'],
      ['#tower_latch', '#float_barge -float_barge #tower_latch']);
    routes[7] = reroute(routes[7],
      ['core_seal tide_toggle #float_barge #sluice', 'core_seal tide_toggle #sluice #float_barge #float_barge -float_barge #sluice #sluice'],
      ['#core_arm ca_c -float_barge', '#core_arm -float_barge #float_barge buoy_gate ca_c -float_barge #float_barge ca_w -float_barge']);
    routes[8] = reroute(routes[8],
      ['a3_north_pier #a3_star_wing @3 -a3_astro', 'a3_north_pier @3 -a3_astro #a3_star_wing -a3_star_wing #a3_star_wing'],
      ['-star_wing', '-star_wing #star_wing -star_wing']);
    routes[8] = reroute(routes[8],
      ['a3_cube_face #a3_cube', 'a3_cube_face -a3_cube -a3_cube -a3_cube'],
      ['a3_wall_seal #a3_cube #a3_cube', 'a3_wall_seal -a3_cube:far -a3_cube'],
      ['a3_wu1 #a3_cube', 'a3_wu1 -a3_cube:far -a3_cube -a3_cube:far'],
      ['a3_spire_roof -a3_cube', 'a3_spire_roof #a3_cube #a3_cube:far #a3_cube'],
      ['#a3_star_wing goal', '#a3_star_wing @0 @3 goal']);
    routes[9] = reroute(routes[9],
      ['#crown_bar #sun_wheel', '#crown_bar crown_bar0 crown_bar1 -sun_wheel:far #sun_wheel #sun_wheel:far'],
      ['ferry', '#wind_skiff -wind_skiff ferry'],
      ['high_seal', 'high_seal #paper_fan -paper_fan'],
      ['far_top', '-reed_bar #reed_bar far_top'],
      ['bowl_a', 'landing far_top #reed_bar -reed_bar bowl_a'],
      ['choir_seal -west_reed #east_reed', 'choir_seal #east_reed -west_reed gallery choir_seal #west_reed -west_reed'],
      ['reed_key_0 #sun_wheel summit_top', 'reed_key_0 -sun_wheel @0 #sun_wheel:far #sun_wheel @1 north_seal reed_key_0 summit_top']);
  }
  if (reverse) {
    routes[7] = reroute(routes[7], ['#roof_arm', '-roof_arm'], ['#core_arm', '-core_arm']);
    // With the detour, visit the dry quay a second time, then leave the
    // raft in the middle berth for the flood and omit one forward stroke.
    routes[7] = detours ? reroute(routes[7],
      ['#tower_latch quay_5 -float_barge dry_3 #float_barge -float_barge core_seal',
        '#tower_latch quay_5 -float_barge dry_3 #float_barge core_seal'],
      ['core_seal tide_toggle #sluice #float_barge #float_barge', 'core_seal tide_toggle #sluice #float_barge'])
      : reroute(routes[7],
        ['#float_barge #tower_latch -float_barge core_seal tide_toggle #float_barge',
          'dry_3 #float_barge #tower_latch core_seal tide_toggle']);
  }
  return routes;
}
