(function () {
  "use strict";

  const container = document.getElementById("canvas-container");
  const pinsLayer = document.getElementById("pins-layer");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b241f);

  const camera = new THREE.PerspectiveCamera(
    42,
    container.clientWidth / Math.max(1, container.clientHeight),
    0.05,
    100
  );
  camera.position.set(-2.45, 1.10, 2.55);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  container.insertBefore(renderer.domElement, pinsLayer);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.8;
  controls.maxDistance = 12;
  controls.autoRotateSpeed = 2.0;

  // Ánh sáng studio 4 điểm giúp nổi bật kim loại thép xanh đen & gỗ óc chó từ Blender
  const hemiLight = new THREE.HemisphereLight(0xf2faf4, 0x2a3830, 1.15);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.55);
  keyLight.position.set(4, 6, 5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xfff0c8, 0.95);
  rimLight.position.set(-5, 3, -4);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xd8eee0, 0.72);
  fillLight.position.set(-2, -3, 4);
  scene.add(fillLight);

  // Lưới tọa độ chiến thuật
  const grid = new THREE.GridHelper(10, 20, 0x3b6e4a, 0x24332a);
  grid.position.y = -1.15;
  scene.add(grid);

  let weaponRoot = null;
  let partEntries = []; // { id, name, group, basePos, explodeVec, pinEl, localAnchor }
  let selectedPartId = null;
  let showPins = true;
  let wireframeEnabled = false;
  let explodeFactor = 0;

  // Vật liệu PBR chuẩn quân sự
  const MAT = {
    steelDark: new THREE.MeshStandardMaterial({ color: 0x262b2d, metalness: 0.78, roughness: 0.34 }),
    steelBright: new THREE.MeshStandardMaterial({ color: 0x626b70, metalness: 0.86, roughness: 0.24 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6d3c1e, metalness: 0.08, roughness: 0.65 }),
    bakelite: new THREE.MeshStandardMaterial({ color: 0x7b2d18, metalness: 0.12, roughness: 0.48 }),
    olive: new THREE.MeshStandardMaterial({ color: 0x3b4d2b, metalness: 0.25, roughness: 0.62 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc99a2e, metalness: 0.82, roughness: 0.30 }),
    tnt: new THREE.MeshStandardMaterial({ color: 0xd9b84a, metalness: 0.05, roughness: 0.72 })
  };

  function cloneMat(mat) {
    return mat.clone();
  }

  function addPart(root, id, name, group, explodeVec, anchorOffset) {
    group.userData.partId = id;
    group.userData.partName = name;
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.partId = id;
        obj.userData.partName = name;
        obj.material = cloneMat(obj.material);
      }
    });
    root.add(group);

    const box = new THREE.Box3().setFromObject(group);
    const center = new THREE.Vector3();
    box.getCenter(center);
    if (anchorOffset) center.add(anchorOffset);

    partEntries.push({
      id: id,
      name: name,
      group: group,
      basePos: group.position.clone(),
      explodeVec: explodeVec,
      localAnchor: center.sub(group.position),
      pinEl: null
    });
  }

  function buildAK47() {
    const root = new THREE.Group();

    // 1. Nòng súng & khối trích khí
    const barrel = new THREE.Group();
    const bTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.55, 20), MAT.steelDark);
    bTube.rotation.x = Math.PI / 2;
    bTube.position.set(0, 0.06, 0.95);
    barrel.add(bTube);

    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 16), MAT.steelDark);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.135, 0.62);
    barrel.add(gasTube);

    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.12, 0.09), MAT.steelDark);
    gasBlock.position.set(0, 0.10, 0.98);
    barrel.add(gasBlock);

    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.07), MAT.steelDark);
    frontSight.position.set(0, 0.12, 1.56);
    barrel.add(frontSight);
    addPart(root, "ak_barrel", "Nòng súng & Bộ phận ngắm", barrel, new THREE.Vector3(0, 0.25, 0.95));

    // 2. Hộp khóa nòng & tay nắm
    const receiver = new THREE.Group();
    const recBox = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.78), MAT.steelDark);
    recBox.position.set(0, 0.01, -0.15);
    receiver.add(recBox);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.30, 0.11), MAT.bakelite);
    grip.position.set(0, -0.20, -0.34);
    grip.rotation.x = 0.28;
    receiver.add(grip);

    const selector = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.035, 0.24), MAT.steelBright);
    selector.position.set(0.062, 0.03, -0.18);
    receiver.add(selector);
    addPart(root, "ak_receiver", "Hộp khóa nòng & Tay nắm", receiver, new THREE.Vector3(0, 0, 0));

    // 3. Nắp hộp khóa nòng
    const cover = new THREE.Group();
    const coverMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.72, 16, 1, false, -Math.PI / 2, Math.PI), MAT.steelDark);
    coverMesh.rotation.x = Math.PI / 2;
    coverMesh.rotation.z = Math.PI / 2;
    coverMesh.position.set(0, 0.095, -0.16);
    cover.add(coverMesh);
    addPart(root, "ak_cover", "Nắp hộp khóa nòng", cover, new THREE.Vector3(0, 0.85, -0.15));

    // 4. Bệ khóa nòng & Bộ phận đẩy về
    const bolt = new THREE.Group();
    const boltCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.48), MAT.steelBright);
    boltCarrier.position.set(0, 0.055, -0.12);
    bolt.add(boltCarrier);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 10), MAT.steelBright);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0.075, 0.055, 0.02);
    bolt.add(handle);

    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.45, 12), MAT.steelBright);
    piston.rotation.x = Math.PI / 2;
    piston.position.set(0, 0.10, 0.34);
    bolt.add(piston);
    addPart(root, "ak_bolt", "Bệ khóa nòng & Bộ phận đẩy về", bolt, new THREE.Vector3(0.45, 0.48, -0.75));

    // 5. Ốp lót tay
    const handguard = new THREE.Group();
    const lowerHg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.56), MAT.wood);
    lowerHg.position.set(0, 0.02, 0.54);
    handguard.add(lowerHg);
    const upperHg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.46), MAT.wood);
    upperHg.position.set(0, 0.135, 0.54);
    handguard.add(upperHg);
    addPart(root, "ak_handguard", "Ốp lót tay & Ống dẫn thoi", handguard, new THREE.Vector3(0, 0.55, 0.45));

    // 6. Báng súng
    const stock = new THREE.Group();
    const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.22, 0.78), MAT.wood);
    stockBody.position.set(0, -0.05, -0.92);
    stockBody.rotation.x = -0.10;
    stock.add(stockBody);
    const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.23, 0.03), MAT.steelDark);
    buttPlate.position.set(0, -0.09, -1.31);
    stock.add(buttPlate);
    addPart(root, "ak_stock", "Báng súng", stock, new THREE.Vector3(0, -0.05, -0.95));

    // 7. Hộp tiếp đạn cong
    const mag = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.16), MAT.bakelite);
      const t = i / 5;
      seg.position.set(0, -0.13 - i * 0.095, 0.10 + Math.pow(t, 1.5) * 0.18);
      seg.rotation.x = -0.12 - t * 0.45;
      mag.add(seg);
    }
    addPart(root, "ak_magazine", "Hộp tiếp đạn cong (30 viên)", mag, new THREE.Vector3(0, -0.95, 0.20));

    // 8. Cò súng & Vòng bảo vệ
    const trigger = new THREE.Group();
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 18, Math.PI), MAT.steelDark);
    guard.rotation.y = Math.PI / 2;
    guard.rotation.z = Math.PI;
    guard.position.set(0, -0.08, -0.19);
    trigger.add(guard);
    const trigBlade = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.08, 0.025), MAT.steelBright);
    trigBlade.position.set(0, -0.09, -0.19);
    trigBlade.rotation.x = 0.25;
    trigger.add(trigBlade);
    addPart(root, "ak_trigger", "Bộ phận cò & Vòng bảo vệ", trigger, new THREE.Vector3(0, -0.55, -0.15));

    return root;
  }

  function buildK54() {
    const root = new THREE.Group();

    // 1. Thân súng & Tay nắm
    const frame = new THREE.Group();
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.92), MAT.steelDark);
    lower.position.set(0, 0.02, 0.12);
    frame.add(lower);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.56, 0.25), MAT.steelDark);
    grip.position.set(0, -0.27, -0.26);
    grip.rotation.x = 0.22;
    frame.add(grip);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.44, 0.18), MAT.bakelite);
    panel.position.set(0, -0.27, -0.26);
    panel.rotation.x = 0.22;
    frame.add(panel);
    addPart(root, "k54_frame", "Thân súng & Tay nắm", frame, new THREE.Vector3(0, 0, 0));

    // 2. Khối khóa nòng (Thanh trượt)
    const slide = new THREE.Group();
    const slideBody = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.02), MAT.steelBright);
    slideBody.position.set(0, 0.14, 0.08);
    slide.add(slideBody);
    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.05), MAT.steelDark);
    rearSight.position.set(0, 0.23, -0.36);
    slide.add(rearSight);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.045, 0.05), MAT.steelDark);
    frontSight.position.set(0, 0.23, 0.53);
    slide.add(frontSight);
    addPart(root, "k54_slide", "Khối khóa nòng (Thanh trượt)", slide, new THREE.Vector3(0, 0.55, -0.65));

    // 3. Nòng súng
    const barrel = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.88, 20), MAT.steelBright);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.13, 0.18);
    barrel.add(tube);
    addPart(root, "k54_barrel", "Nòng súng", barrel, new THREE.Vector3(0, 0.20, 0.85));

    // 4. Lò xo đẩy về
    const spring = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 12), MAT.steelDark);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(0, 0.05, 0.24);
    spring.add(rod);
    addPart(root, "k54_spring", "Lò xo đẩy về & Cốt lò xo", spring, new THREE.Vector3(0, -0.25, 0.75));

    // 5. Hộp tiếp đạn
    const mag = new THREE.Group();
    const magBox = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.52, 0.18), MAT.steelBright);
    magBox.position.set(0, -0.32, -0.27);
    magBox.rotation.x = 0.22;
    mag.add(magBox);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.04, 0.21), MAT.steelDark);
    magBase.position.set(0, -0.58, -0.33);
    magBase.rotation.x = 0.22;
    mag.add(magBase);
    addPart(root, "k54_magazine", "Hộp tiếp đạn (8 viên)", mag, new THREE.Vector3(0, -0.95, -0.22));

    // 6. Cò súng & Búa đập
    const trig = new THREE.Group();
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 8, 18, Math.PI), MAT.steelDark);
    guard.rotation.y = Math.PI / 2;
    guard.rotation.z = Math.PI;
    guard.position.set(0, -0.04, 0.02);
    trig.add(guard);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.03), MAT.steelBright);
    blade.position.set(0, -0.06, 0.02);
    blade.rotation.x = 0.2;
    trig.add(blade);
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.10, 0.06), MAT.steelBright);
    hammer.position.set(0, 0.10, -0.45);
    hammer.rotation.x = -0.35;
    trig.add(hammer);
    addPart(root, "k54_trigger", "Cò súng & Búa đập", trig, new THREE.Vector3(0, -0.45, 0.15));

    return root;
  }

  function buildF1() {
    const root = new THREE.Group();

    // 1. Vỏ gang khía múi
    const body = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), MAT.olive);
    shell.scale.set(0.86, 1.18, 0.86);
    shell.position.set(0, -0.1, 0);
    body.add(shell);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.18, 16), MAT.olive);
    neck.position.set(0, 0.42, 0);
    body.add(neck);
    addPart(root, "f1_body", "Vỏ gang khía múi", body, new THREE.Vector3(-0.75, -0.15, 0));

    // 2. Lõi thuốc nổ TNT bên trong
    const charge = new THREE.Group();
    const tntMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), MAT.tnt);
    tntMesh.scale.set(0.84, 1.12, 0.84);
    tntMesh.position.set(0, -0.1, 0);
    charge.add(tntMesh);
    addPart(root, "f1_charge", "Thuốc nổ TNT bên trong", charge, new THREE.Vector3(0, -0.15, 0));

    // 3. Kíp nổ
    const det = new THREE.Group();
    const detTube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.45, 16), MAT.brass);
    detTube.position.set(0, 0.15, 0);
    det.add(detTube);
    addPart(root, "f1_detonator", "Kíp nổ & Hạt lửa", det, new THREE.Vector3(0, 0.55, 0));

    // 4. Bộ phận gây nổ (Ngòi nổ)
    const fuze = new THREE.Group();
    const fuzeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 18), MAT.steelBright);
    fuzeCap.position.set(0, 0.62, 0);
    fuze.add(fuzeCap);
    addPart(root, "f1_fuze", "Bộ phận gây nổ (Ngòi nổ)", fuze, new THREE.Vector3(0, 0.95, 0));

    // 5. Cần bẩy (Mỏ vịt)
    const lever = new THREE.Group();
    const topArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.34), MAT.olive);
    topArm.position.set(0.14, 0.75, 0);
    lever.add(topArm);
    const sideArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.14), MAT.olive);
    sideArm.position.set(0.42, 0.36, 0);
    sideArm.rotation.z = 0.14;
    lever.add(sideArm);
    addPart(root, "f1_lever", "Cần bẩy an toàn (Mỏ vịt)", lever, new THREE.Vector3(0.85, 0.65, 0));

    // 6. Chốt an toàn & Vòng kéo
    const pin = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 10, 24), MAT.steelBright);
    ring.position.set(-0.26, 0.68, 0);
    pin.add(ring);
    const pinRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 10), MAT.steelBright);
    pinRod.rotation.z = Math.PI / 2;
    pinRod.position.set(-0.08, 0.68, 0);
    pin.add(pinRod);
    addPart(root, "f1_pin", "Chốt an toàn & Vòng kéo", pin, new THREE.Vector3(-0.75, 0.85, 0));

    return root;
  }

  function buildB41() {
    const root = new THREE.Group();

    // 1. Thân ống phóng & Loa phụt
    const tube = new THREE.Group();
    const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.0, 22), MAT.olive);
    mainTube.rotation.x = Math.PI / 2;
    mainTube.position.set(0, 0.05, 0);
    tube.add(mainTube);

    const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.55, 22), MAT.olive);
    chamber.rotation.x = Math.PI / 2;
    chamber.position.set(0, 0.05, -0.35);
    tube.add(chamber);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.13, 0.34, 22, 1, true), MAT.steelDark);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.05, -1.16);
    tube.add(nozzle);
    addPart(root, "b41_tube", "Thân ống phóng & Loa phụt", tube, new THREE.Vector3(0, 0, 0));

    // 2. Ốp gỗ cách nhiệt
    const wood = new THREE.Group();
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.68, 20), MAT.wood);
    shield.rotation.x = Math.PI / 2;
    shield.position.set(0, 0.05, -0.32);
    wood.add(shield);
    addPart(root, "b41_wood", "Ốp gỗ cách nhiệt", wood, new THREE.Vector3(0, 0.62, -0.25));

    // 3. Tay nắm & Cò súng
    const grip = new THREE.Group();
    const frontGrip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.10), MAT.bakelite);
    frontGrip.position.set(0, -0.15, 0.55);
    frontGrip.rotation.x = 0.15;
    grip.add(frontGrip);
    const rearGrip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.25, 0.09), MAT.bakelite);
    rearGrip.position.set(0, -0.14, 0.12);
    grip.add(rearGrip);
    addPart(root, "b41_grip", "Tay nắm & Bộ phận cò", grip, new THREE.Vector3(0, -0.75, 0.2));

    // 4. Kính ngắm quang học & Thước ngắm
    const sight = new THREE.Group();
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.38, 16), MAT.steelDark);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(-0.14, 0.16, 0.22);
    sight.add(scope);
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.10), MAT.steelDark);
    mount.position.set(-0.08, 0.11, 0.22);
    sight.add(mount);
    addPart(root, "b41_sight", "Kính ngắm quang học PGO-7", sight, new THREE.Vector3(-0.85, 0.55, 0.15));

    // 5. Đầu đạn lõm xuyên giáp PG-7
    const warhead = new THREE.Group();
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 22), MAT.olive);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.05, 1.48);
    warhead.add(nose);
    const coneBack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.07, 0.24, 22), MAT.olive);
    coneBack.rotation.x = Math.PI / 2;
    coneBack.position.set(0, 0.05, 1.15);
    warhead.add(coneBack);
    const fuseTip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.14, 14), MAT.steelBright);
    fuseTip.rotation.x = Math.PI / 2;
    fuseTip.position.set(0, 0.05, 1.72);
    warhead.add(fuseTip);
    addPart(root, "b41_warhead", "Đầu đạn lõm xuyên giáp PG-7", warhead, new THREE.Vector3(0, 0, 1.35));

    // 6. Ống liều phóng & Cánh ổn định
    const booster = new THREE.Group();
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.55, 16), MAT.brass);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.05, 0.78);
    booster.add(tail);
    addPart(root, "b41_booster", "Ống liều phóng & Cánh ổn định", booster, new THREE.Vector3(0, 0, 0.72));

    return root;
  }

  function buildSTV215() {
    const root = new THREE.Group();

    // 1. Nòng súng & Loa che lửa đầu nòng
    const barrel = new THREE.Group();
    const bTube = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.034, 1.08, 20), MAT.steelDark);
    bTube.rotation.x = Math.PI / 2;
    bTube.position.set(0, 0.06, 0.72);
    barrel.add(bTube);
    const flash = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.14, 16), MAT.steelDark);
    flash.rotation.x = Math.PI / 2;
    flash.position.set(0, 0.06, 1.30);
    barrel.add(flash);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.06), MAT.steelDark);
    frontSight.position.set(0, 0.12, 1.15);
    barrel.add(frontSight);
    addPart(root, "stv_barrel", "Nòng súng & Loa che lửa", barrel, new THREE.Vector3(0, 0.22, 0.90));

    // 2. Thân súng, Tay nắm & Cần chọn chế độ bắn
    const receiver = new THREE.Group();
    const recBox = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.165, 0.78), MAT.steelDark);
    recBox.position.set(0, 0.01, -0.14);
    receiver.add(recBox);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.31, 0.115), MAT.olive);
    grip.position.set(0, -0.20, -0.33);
    grip.rotation.x = 0.26;
    receiver.add(grip);
    addPart(root, "stv_receiver", "Thân súng & Tay nắm polymer", receiver, new THREE.Vector3(0, 0, 0));

    // 3. Nắp hộp khóa nòng & Ray Picatinny
    const cover = new THREE.Group();
    const coverMesh = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.075, 0.72), MAT.steelDark);
    coverMesh.position.set(0, 0.12, -0.15);
    cover.add(coverMesh);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.64), MAT.steelBright);
    rail.position.set(0, 0.168, -0.15);
    cover.add(rail);
    addPart(root, "stv_cover", "Nắp hộp khóa nòng & Ray Picatinny", cover, new THREE.Vector3(0, 0.85, -0.15));

    // 4. Bệ khóa nòng & Bộ phận đẩy về
    const bolt = new THREE.Group();
    const boltCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.46), MAT.steelBright);
    boltCarrier.position.set(0, 0.055, -0.12);
    bolt.add(boltCarrier);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 10), MAT.steelBright);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(-0.075, 0.065, 0.04);
    bolt.add(handle);
    addPart(root, "stv_bolt", "Bệ khóa nòng & Tay kéo bệ khóa nòng", bolt, new THREE.Vector3(-0.45, 0.48, -0.75));

    // 5. Ốp lót tay polymer
    const handguard = new THREE.Group();
    const hg = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.145, 0.54), MAT.olive);
    hg.position.set(0, 0.05, 0.52);
    handguard.add(hg);
    addPart(root, "stv_handguard", "Ốp lót tay polymer & Ray phụ kiện", handguard, new THREE.Vector3(0, 0.55, 0.45));

    // 6. Báng gập polymer
    const stock = new THREE.Group();
    const stockBar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.16, 0.72), MAT.olive);
    stockBar.position.set(0, -0.02, -0.88);
    stock.add(stockBar);
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.24, 0.05), MAT.steelDark);
    butt.position.set(0, -0.05, -1.24);
    stock.add(butt);
    addPart(root, "stv_stock", "Báng gập polymer", stock, new THREE.Vector3(0, -0.05, -0.95));

    // 7. Hộp tiếp đạn cong (30 viên)
    const mag = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.11, 0.16), MAT.steelDark);
      const t = i / 5;
      seg.position.set(0, -0.13 - i * 0.095, 0.10 + Math.pow(t, 1.5) * 0.18);
      seg.rotation.x = -0.12 - t * 0.45;
      mag.add(seg);
    }
    addPart(root, "stv_magazine", "Hộp tiếp đạn cong (30 viên)", mag, new THREE.Vector3(0, -0.95, 0.20));

    return root;
  }

  function disposeObject3D(obj) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.geometry) {
        child.geometry.dispose();
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap", "alphaMap"].forEach((key) => {
            if (m[key]) {
              m[key].dispose();
            }
          });
          m.dispose();
        });
      }
    });
  }

  function clearCurrentWeapon() {
    if (typeof clearSimFx === "function") clearSimFx();
    if (weaponRoot) {
      scene.remove(weaponRoot);
      disposeObject3D(weaponRoot);
      weaponRoot = null;
    }
    if (renderer && renderer.renderLists) {
      renderer.renderLists.dispose();
    }
    partEntries.forEach((p) => {
      if (p.pinEl && p.pinEl.parentNode) p.pinEl.parentNode.removeChild(p.pinEl);
    });
    partEntries = [];
    selectedPartId = null;
    explodeFactor = 0;
  }

  function createPins() {
    partEntries.forEach((entry, idx) => {
      const pin = document.createElement("div");
      pin.className = "pin";
      pin.textContent = String(idx + 1);
      pin.addEventListener("click", (e) => {
        e.stopPropagation();
        selectPartById(entry.id, true);
      });
      pinsLayer.appendChild(pin);
      entry.pinEl = pin;
    });
  }

  function updatePins() {
    if (!showPins || !weaponRoot) {
      pinsLayer.style.display = "none";
      return;
    }
    pinsLayer.style.display = "block";
    const width = container.clientWidth;
    const height = container.clientHeight;
    const tempV = new THREE.Vector3();

    partEntries.forEach((entry) => {
      if (!entry.pinEl) return;
      if (entry.useGroupWorld) {
        tempV.copy(entry.localAnchor).applyMatrix4(entry.group.matrixWorld);
      } else {
        tempV.copy(entry.localAnchor).add(entry.group.position);
        tempV.applyMatrix4(weaponRoot.matrixWorld);
      }
      tempV.project(camera);
      if (tempV.z > 1) {
        entry.pinEl.style.display = "none";
      } else {
        entry.pinEl.style.display = "flex";
        entry.pinEl.style.left = `${(tempV.x * 0.5 + 0.5) * width}px`;
        entry.pinEl.style.top = `${(-tempV.y * 0.5 + 0.5) * height}px`;
      }
      entry.pinEl.classList.toggle("active", entry.id === selectedPartId);
    });
  }

  function applyHighlight() {
    partEntries.forEach((entry) => {
      const isSelected = entry.id === selectedPartId;
      entry.group.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          obj.material.emissive = new THREE.Color(isSelected ? 0xfbc02d : 0x000000);
          obj.material.emissiveIntensity = isSelected ? 0.45 : 0.0;
          obj.material.wireframe = wireframeEnabled;
        }
      });
    });
  }

  function selectPartById(partId, notifyAndroid) {
    if (practice.active && typeof handlePracticeTap === "function") {
      handlePracticeTap(partId);
      return;
    }
    selectedPartId = partId;
    applyHighlight();
    const found = partEntries.find((p) => p.id === partId);
    if (notifyAndroid && found && window.AndroidBridge && window.AndroidBridge.onPartSelected) {
      window.AndroidBridge.onPartSelected(found.id, found.name);
    }
  }

  function buildCKC() {
    const root = new THREE.Group();

    const barrel = new THREE.Group();
    const bTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.55, 18), MAT.steelDark);
    bTube.rotation.x = Math.PI / 2;
    bTube.position.set(0, 0.05, 0.85);
    barrel.add(bTube);
    const bayonet = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.04, 0.58), MAT.steelBright);
    bayonet.position.set(0, -0.02, 1.25);
    barrel.add(bayonet);
    addPart(root, "ckc_barrel", "Nòng súng & Lê gập", barrel, new THREE.Vector3(0, 0.25, 0.95));

    const stock = new THREE.Group();
    const fullStock = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.16, 1.85), MAT.wood);
    fullStock.position.set(0, -0.04, -0.15);
    stock.add(fullStock);
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.24, 0.55), MAT.wood);
    butt.position.set(0, -0.09, -0.95);
    butt.rotation.x = -0.12;
    stock.add(butt);
    addPart(root, "ckc_stock", "Thân gỗ & Báng súng", stock, new THREE.Vector3(0, -0.35, -0.45));

    const receiver = new THREE.Group();
    const recBox = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.14, 0.72), MAT.steelDark);
    recBox.position.set(0, 0.05, -0.12);
    receiver.add(recBox);
    addPart(root, "ckc_receiver", "Hộp khóa nòng", receiver, new THREE.Vector3(0, 0, 0));

    const bolt = new THREE.Group();
    const boltBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.42), MAT.steelBright);
    boltBody.position.set(0, 0.11, -0.10);
    bolt.add(boltBody);
    addPart(root, "ckc_bolt", "Khóa nòng & Bệ khóa nòng", bolt, new THREE.Vector3(0.45, 0.55, -0.45));

    const mag = new THREE.Group();
    const magBox = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.18, 0.26), MAT.steelDark);
    magBox.position.set(0, -0.14, 0.08);
    mag.add(magBox);
    addPart(root, "ckc_magazine", "Hộp tiếp đạn liền (10 viên)", mag, new THREE.Vector3(0, -0.85, 0.15));

    return root;
  }

  function buildRPK() {
    const root = new THREE.Group();

    const barrel = new THREE.Group();
    const bTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.85, 20), MAT.steelDark);
    bTube.rotation.x = Math.PI / 2;
    bTube.position.set(0, 0.06, 1.05);
    barrel.add(bTube);
    const gas = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.76, 16), MAT.steelDark);
    gas.rotation.x = Math.PI / 2;
    gas.position.set(0, 0.135, 0.65);
    barrel.add(gas);
    addPart(root, "rpk_barrel", "Nòng súng dài & Khối trích khí", barrel, new THREE.Vector3(0, 0.25, 0.95));

    const bipod = new THREE.Group();
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 10), MAT.steelDark);
    legL.position.set(-0.14, -0.18, 1.65);
    legL.rotation.z = 0.28;
    bipod.add(legL);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 10), MAT.steelDark);
    legR.position.set(0.14, -0.18, 1.65);
    legR.rotation.z = -0.28;
    bipod.add(legR);
    addPart(root, "rpk_bipod", "Chân súng hai càng", bipod, new THREE.Vector3(0, -0.65, 0.75));

    const receiver = new THREE.Group();
    const recBox = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.165, 0.78), MAT.steelDark);
    recBox.position.set(0, 0.01, -0.15);
    receiver.add(recBox);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.30, 0.11), MAT.bakelite);
    grip.position.set(0, -0.20, -0.34);
    grip.rotation.x = 0.28;
    receiver.add(grip);
    addPart(root, "rpk_receiver", "Hộp khóa nòng & Tay nắm", receiver, new THREE.Vector3(0, 0, 0));

    const cover = new THREE.Group();
    const coverMesh = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.06, 0.72), MAT.steelDark);
    coverMesh.position.set(0, 0.11, -0.16);
    cover.add(coverMesh);
    addPart(root, "rpk_cover", "Nắp hộp khóa nòng & Thước ngắm", cover, new THREE.Vector3(0, 0.85, -0.15));

    const stock = new THREE.Group();
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.24, 0.78), MAT.wood);
    st.position.set(0, -0.06, -0.92);
    stock.add(st);
    addPart(root, "rpk_stock", "Báng súng lớn", stock, new THREE.Vector3(0, -0.05, -0.95));

    const mag = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.16), MAT.bakelite);
      const t = i / 6;
      seg.position.set(0, -0.14 - i * 0.105, 0.10 + Math.pow(t, 1.5) * 0.22);
      seg.rotation.x = -0.12 - t * 0.48;
      mag.add(seg);
    }
    addPart(root, "rpk_magazine", "Hộp tiếp đạn 40 viên (hoặc trống 75 viên)", mag, new THREE.Vector3(0, -0.95, 0.20));

    return root;
  }

  function buildK57() {
    const root = new THREE.Group();

    const barrel = new THREE.Group();
    const bTube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 1.55, 20), MAT.steelDark);
    bTube.rotation.x = Math.PI / 2;
    bTube.position.set(0, 0.22, 0.65);
    barrel.add(bTube);
    addPart(root, "k57_barrel", "Nòng súng có cánh tản nhiệt", barrel, new THREE.Vector3(0, 0.45, 0.85));

    const receiver = new THREE.Group();
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.92), MAT.steelDark);
    rec.position.set(0, 0.20, -0.25);
    receiver.add(rec);
    const grips = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.14), MAT.wood);
    grips.position.set(0, 0.18, -0.78);
    receiver.add(grips);
    addPart(root, "k57_receiver", "Hộp khóa nòng & Tay nắm sau", receiver, new THREE.Vector3(0, 0.35, -0.35));

    const shield = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.68, 0.03), MAT.olive);
    plate.position.set(0, 0.25, 0.15);
    plate.rotation.x = -0.15;
    shield.add(plate);
    addPart(root, "k57_shield", "Lá chắn thép bảo vệ", shield, new THREE.Vector3(0, 0.75, 0.35));

    const wheels = new THREE.Group();
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 14), MAT.olive);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, -0.25, 0.05);
    wheels.add(axle);
    const wL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.09, 24), MAT.steelDark);
    wL.rotation.z = Math.PI / 2;
    wL.position.set(-0.54, -0.25, 0.05);
    wheels.add(wL);
    const wR = wL.clone();
    wR.position.set(0.54, -0.25, 0.05);
    wheels.add(wR);
    const trail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.35), MAT.olive);
    trail.position.set(0, -0.35, -0.65);
    trail.rotation.x = 0.22;
    wheels.add(trail);
    addPart(root, "k57_carriage", "Giá súng có bánh xe & Càng súng", wheels, new THREE.Vector3(0, -0.55, 0));

    const ammoBox = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.32), MAT.olive);
    box.position.set(0.28, 0.12, -0.15);
    ammoBox.add(box);
    addPart(root, "k57_ammo", "Hộp dây băng đạn (250 viên)", ammoBox, new THREE.Vector3(0.75, 0.15, 0));

    return root;
  }

  function buildCoi60() {
    const root = new THREE.Group();

    const tube = new THREE.Group();
    const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 1.55, 22), MAT.olive);
    mainTube.position.set(0, 0.15, 0.10);
    mainTube.rotation.x = 0.55;
    tube.add(mainTube);
    const breech = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), MAT.steelDark);
    breech.position.set(0, -0.52, -0.32);
    tube.add(breech);
    addPart(root, "coi60_tube", "Nòng súng cối 60mm & Đuôi nòng", tube, new THREE.Vector3(0, 0.75, 0.35));

    const baseplate = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.62), MAT.olive);
    plate.position.set(0, -0.62, -0.35);
    baseplate.add(plate);
    addPart(root, "coi60_baseplate", "Bàn đế chịu lực", baseplate, new THREE.Vector3(0, -0.55, -0.65));

    const bipod = new THREE.Group();
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.98, 12), MAT.olive);
    legL.position.set(-0.28, -0.22, 0.36);
    legL.rotation.z = -0.28;
    bipod.add(legL);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.98, 12), MAT.olive);
    legR.position.set(0.28, -0.22, 0.36);
    legR.rotation.z = 0.28;
    bipod.add(legR);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 16), MAT.steelDark);
    collar.position.set(0, 0.22, 0.15);
    collar.rotation.x = 0.55;
    bipod.add(collar);
    addPart(root, "coi60_bipod", "Giá hai chân & Cơ cấu tầm hướng", bipod, new THREE.Vector3(0, -0.15, 0.75));

    const sight = new THREE.Group();
    const sBox = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.14), MAT.steelDark);
    sBox.position.set(-0.18, 0.28, 0.12);
    sight.add(sBox);
    addPart(root, "coi60_sight", "Kính ngắm quang học MP-41", sight, new THREE.Vector3(-0.65, 0.45, 0.25));

    const shell = new THREE.Group();
    const sBody = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 12), MAT.olive);
    sBody.scale.set(0.8, 1.5, 0.8);
    sBody.position.set(0.55, 0.65, 0.55);
    sBody.rotation.x = 0.55;
    shell.add(sBody);
    addPart(root, "coi60_ammo", "Đạn cối 60mm", shell, new THREE.Vector3(0.45, 0.65, 0.45));

    return root;
  }

  function buildBocPha() {
    const root = new THREE.Group();

    const block = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.62), MAT.olive);
    box.position.set(0, 0, 0);
    block.add(box);
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.65), MAT.tnt);
    wrap.position.set(0, 0, 0);
    block.add(wrap);
    addPart(root, "bp_charge", "Khối thuốc nổ TNT / C4 bọc ngoài", block, new THREE.Vector3(0, -0.35, 0));

    const tube = new THREE.Group();
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.55, 20), MAT.steelBright);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, -0.45, 0.55);
    tube.add(pipe);
    addPart(root, "bp_tube", "Ống bọc phá dài (Phá hàng rào kẽm gai)", tube, new THREE.Vector3(0, -0.65, 0.75));

    const det = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.35, 14), MAT.brass);
    cap.position.set(0, 0.35, 0);
    det.add(cap);
    addPart(root, "bp_detonator", "Kíp nổ số 8", det, new THREE.Vector3(0, 0.65, 0));

    const fuse = new THREE.Group();
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 10), MAT.bakelite);
    cord.position.set(0.18, 0.55, 0);
    cord.rotation.z = -0.45;
    fuse.add(cord);
    addPart(root, "bp_fuse", "Dây cháy chậm & Nụ xùy", fuse, new THREE.Vector3(0.55, 0.85, 0));

    return root;
  }

  function buildPK127() {
    const root = new THREE.Group();

    const barrel = new THREE.Group();
    const bTube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.95, 22), MAT.steelDark);
    bTube.rotation.x = Math.PI / 2;
    bTube.position.set(0, 0.45, 0.85);
    barrel.add(bTube);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.24), MAT.steelBright);
    muzzle.position.set(0, 0.45, 1.88);
    barrel.add(muzzle);
    addPart(root, "pk127_barrel", "Nòng súng 12,7mm & Loa giảm giật", barrel, new THREE.Vector3(0, 0.55, 0.95));

    const receiver = new THREE.Group();
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 1.05), MAT.steelDark);
    rec.position.set(0, 0.42, -0.35);
    receiver.add(rec);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.20, 0.15), MAT.wood);
    handle.position.set(0, 0.42, -0.95);
    receiver.add(handle);
    addPart(root, "pk127_receiver", "Hộp khóa nòng & Tay nắm kép", receiver, new THREE.Vector3(0, 0.45, -0.45));

    const sight = new THREE.Group();
    const ringSight = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 8, 24), MAT.steelBright);
    ringSight.position.set(-0.22, 0.72, 0.05);
    sight.add(ringSight);
    addPart(root, "pk127_sight", "Kính ngắm phòng không vòng tròn", sight, new THREE.Vector3(-0.65, 0.75, 0));

    const tripod = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.72, 16), MAT.olive);
    post.position.set(0, 0.02, -0.15);
    tripod.add(post);
    const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 12), MAT.olive);
    leg1.position.set(0, -0.45, 0.42);
    leg1.rotation.x = -0.65;
    tripod.add(leg1);
    const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 12), MAT.olive);
    leg2.position.set(-0.42, -0.45, -0.48);
    leg2.rotation.x = 0.55;
    leg2.rotation.z = -0.45;
    tripod.add(leg2);
    const leg3 = leg2.clone();
    leg3.position.set(0.42, -0.45, -0.48);
    leg3.rotation.z = 0.45;
    tripod.add(leg3);
    addPart(root, "pk127_tripod", "Giá ba chân phòng không / bắn mặt đất", tripod, new THREE.Vector3(0, -0.65, 0));

    const ammo = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, 0.38), MAT.olive);
    box.position.set(0.32, 0.38, -0.15);
    ammo.add(box);
    addPart(root, "pk127_ammo", "Hộp đạn 12,7×108 mm (50 viên)", ammo, new THREE.Vector3(0.75, 0.35, 0));

    return root;
  }

  function buildT54() {
    const root = new THREE.Group();

    const hull = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 2.25), MAT.olive);
    body.position.set(0, -0.12, 0);
    hull.add(body);
    const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.48), MAT.olive);
    frontSlope.position.set(0, -0.16, 1.15);
    frontSlope.rotation.x = 0.45;
    hull.add(frontSlope);
    addPart(root, "t54_hull", "Thân xe bọc thép", hull, new THREE.Vector3(0, 0, 0));

    const tracks = new THREE.Group();
    const trackL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 2.38), MAT.steelDark);
    trackL.position.set(-0.66, -0.26, 0);
    tracks.add(trackL);
    const trackR = trackL.clone();
    trackR.position.set(0.66, -0.26, 0);
    tracks.add(trackR);
    addPart(root, "t54_tracks", "Hệ thống xích & Bánh chịu tải", tracks, new THREE.Vector3(0, -0.65, 0));

    const turret = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 12), MAT.olive);
    dome.scale.set(1.05, 0.56, 1.18);
    dome.position.set(0, 0.18, 0.08);
    turret.add(dome);
    addPart(root, "t54_turret", "Tháp pháo đúc bán cầu", turret, new THREE.Vector3(0, 0.65, 0));

    const gun = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.065, 1.95, 20), MAT.olive);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.22, 1.35);
    gun.add(barrel);
    const evac = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.26, 18), MAT.olive);
    evac.rotation.x = Math.PI / 2;
    evac.position.set(0, 0.22, 2.05);
    gun.add(evac);
    addPart(root, "t54_gun", "Pháo chính 100mm (D-10T2S)", gun, new THREE.Vector3(0, 0.45, 1.25));

    const mg = new THREE.Group();
    const dshk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 12), MAT.steelDark);
    dshk.rotation.x = Math.PI / 2;
    dshk.position.set(0.24, 0.54, 0.25);
    mg.add(dshk);
    addPart(root, "t54_mg", "Súng máy phòng không 12,7mm trên nóc", mg, new THREE.Vector3(0.45, 0.95, 0.25));

    const engine = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 0.65), MAT.steelBright);
    deck.position.set(0, 0.10, -0.78);
    engine.add(deck);
    addPart(root, "t54_engine", "Khoang động cơ Diesel V-55", engine, new THREE.Vector3(0, 0.45, -0.95));

    return root;
  }

  function buildSu30() {
    const root = new THREE.Group();

    const fuselage = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.35, 18), MAT.steelBright);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0, 0);
    fuselage.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68, 18), MAT.steelDark);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0, 1.50);
    fuselage.add(nose);
    addPart(root, "su30_fuselage", "Thân máy bay & Mũi radar", fuselage, new THREE.Vector3(0, 0, 0));

    const canopy = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), MAT.brass);
    glass.scale.set(0.85, 0.72, 2.4);
    glass.position.set(0, 0.16, 0.72);
    canopy.add(glass);
    addPart(root, "su30_canopy", "Buồng lái 2 phi công", canopy, new THREE.Vector3(0, 0.68, 0.45));

    const wings = new THREE.Group();
    const wingShape = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.045, 0.85), MAT.steelBright);
    wingShape.position.set(0, 0, -0.15);
    wings.add(wingShape);
    addPart(root, "su30_wings", "Cánh chính & Giá treo vũ khí", wings, new THREE.Vector3(0, 0.35, 0));

    const tail = new THREE.Group();
    const finL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.52, 0.45), MAT.steelDark);
    finL.position.set(-0.26, 0.28, -0.95);
    tail.add(finL);
    const finR = finL.clone();
    finR.position.set(0.26, 0.28, -0.95);
    tail.add(finR);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.035, 0.42), MAT.steelBright);
    hStab.position.set(0, 0, -1.02);
    tail.add(hStab);
    addPart(root, "su30_tail", "Cụm đuôi đứng kép & Cánh lái", tail, new THREE.Vector3(0, 0.65, -0.85));

    const engines = new THREE.Group();
    const engL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.85, 16), MAT.steelDark);
    engL.rotation.x = Math.PI / 2;
    engL.position.set(-0.18, -0.05, -0.88);
    engines.add(engL);
    const engR = engL.clone();
    engR.position.set(0.18, -0.05, -0.88);
    engines.add(engR);
    addPart(root, "su30_engines", "2 Động cơ phản lực AL-31FP", engines, new THREE.Vector3(0, -0.45, -0.95));

    return root;
  }

  function buildMin() {
    const root = new THREE.Group();

    const body = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.24, 28), MAT.olive);
    disc.position.set(0, -0.05, 0);
    body.add(disc);
    addPart(root, "min_body", "Vỏ kim loại / Nhựa mìn chống tăng", body, new THREE.Vector3(0, -0.35, 0));

    const charge = new THREE.Group();
    const tntDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.16, 26), MAT.tnt);
    tntDisc.position.set(0, -0.05, 0);
    charge.add(tntDisc);
    addPart(root, "min_charge", "Thuốc nổ chính (TNT 5,7 kg)", charge, new THREE.Vector3(0, 0.15, 0));

    const fuze = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.08, 22), MAT.steelDark);
    plate.position.set(0, 0.12, 0);
    fuze.add(plate);
    addPart(root, "min_fuze", "Ngòi nổ đè nổ MV-5", fuze, new THREE.Vector3(0, 0.65, 0));

    const claymore = new THREE.Group();
    const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, 0.12), MAT.olive);
    cBody.position.set(0, -0.05, 0.85);
    claymore.add(cBody);
    addPart(root, "min_claymore", "Mìn định hướng (MDH) kèm chân gập", claymore, new THREE.Vector3(0, 0.25, 0.85));

    return root;
  }

  function buildBom() {
    const root = new THREE.Group();

    const body = new THREE.Group();
    const mainBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 1.55, 24), MAT.olive);
    mainBody.rotation.x = Math.PI / 2;
    mainBody.position.set(0, 0, 0);
    body.add(mainBody);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 14), MAT.olive);
    nose.scale.set(1, 1, 1.35);
    nose.position.set(0, 0, 0.78);
    body.add(nose);
    addPart(root, "bom_body", "Thân bom thép & Thuốc nổ", body, new THREE.Vector3(0, 0, 0));

    const fuze = new THREE.Group();
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.18, 16), MAT.steelBright);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0, 1.20);
    fuze.add(tip);
    addPart(root, "bom_fuze", "Ngòi nổ đầu & Ngòi nổ đuôi", fuze, new THREE.Vector3(0, 0, 0.85));

    const fins = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.28, 20, 1, true), MAT.steelDark);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0, -1.05);
    fins.add(ring);
    const finH = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.025, 0.45), MAT.steelDark);
    finH.position.set(0, 0, -0.98);
    fins.add(finH);
    const finV = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.68, 0.45), MAT.steelDark);
    finV.position.set(0, 0, -0.98);
    fins.add(finV);
    addPart(root, "bom_fins", "Cụm cánh đuôi ổn định", fins, new THREE.Vector3(0, 0, -0.85));

    const lug = new THREE.Group();
    const hook1 = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 16), MAT.steelBright);
    hook1.position.set(0, 0.30, 0.15);
    lug.add(hook1);
    const hook2 = hook1.clone();
    hook2.position.set(0, 0.30, -0.15);
    lug.add(hook2);
    addPart(root, "bom_lugs", "Móc treo bom lên máy bay", lug, new THREE.Vector3(0, 0.65, 0));

    return root;
  }

  function loadProceduralWeapon(weaponId) {
    clearCurrentWeapon();
    let root;
    switch (weaponId) {
      case "k54": root = buildK54(); break;
      case "stv215": root = buildSTV215(); break;
      case "luudan_f1": root = buildF1(); break;
      case "b41": root = buildB41(); break;
      case "ckc": root = buildCKC(); break;
      case "rpk": root = buildRPK(); break;
      case "k57": root = buildK57(); break;
      case "coi60": root = buildCoi60(); break;
      case "bocpha": root = buildBocPha(); break;
      case "pk127": root = buildPK127(); break;
      case "t54": root = buildT54(); break;
      case "su30": root = buildSu30(); break;
      case "min_chongtang": root = buildMin(); break;
      case "bom_pha": root = buildBom(); break;
      case "ak47":
      default:
        root = buildAK47();
        break;
    }
    weaponRoot = root;
    scene.add(weaponRoot);
    createPins();
    resetCamera();
  }

  // Bản đồ các cụm bộ phận tách rời chuẩn tháo lắp cho mô hình Blender (.glb)
  // Trục Three.js khi ngắm về +Z (đầu nòng): -X = BÊN PHẢI xạ thủ, +X = BÊN TRÁI xạ thủ
  const BLENDER_PART_MAP = {
    ak47: [
      { id: "ak_barrel", name: "Nòng súng & Bộ phận ngắm", exp: [0, 0.22, 0.85], off: [0, 0.08, 0.42] },
      { id: "ak_receiver", name: "Hộp khóa nòng & Tay nắm", exp: [0, 0, 0], off: [0, -0.18, -0.34] },
      { id: "ak_cover", name: "Nắp hộp khóa nòng", exp: [0, 0.78, -0.12], off: [0, 0.08, -0.05] },
      { id: "ak_bolt", name: "Bệ khóa nòng & Bộ phận đẩy về", exp: [-0.42, 0.44, -0.68], off: [-0.08, 0.05, -0.08] },
      { id: "ak_handguard", name: "Ốp lót tay & Ống dẫn thoi", exp: [0, 0.50, 0.40], off: [0, 0.04, 0.14] },
      { id: "ak_stock", name: "Báng súng", exp: [0, -0.05, -0.88], off: [0, 0, 0] },
      { id: "ak_magazine", name: "Hộp tiếp đạn cong (30 viên)", exp: [0, -0.88, 0.18], off: [0, 0, 0] },
      { id: "ak_trigger", name: "Bộ phận cò & Vòng bảo vệ", exp: [0, -0.50, -0.14], off: [0, -0.05, 0.04] }
    ],
    stv215: [
      { id: "stv_barrel", name: "Nòng súng & Loa che lửa", exp: [0, 0.20, 0.82] },
      { id: "stv_receiver", name: "Thân súng & Tay nắm polymer", exp: [0, 0, 0], off: [0, -0.16, -0.26] },
      { id: "stv_cover", name: "Nắp hộp khóa nòng & Ray Picatinny", exp: [0, 0.78, -0.12] },
      { id: "stv_bolt", name: "Bệ khóa nòng & Tay kéo bệ khóa nòng", exp: [-0.42, 0.42, -0.68], off: [-0.08, 0.05, -0.06] },
      { id: "stv_handguard", name: "Ốp lót tay polymer & Ray phụ kiện", exp: [0, 0.50, 0.40], off: [0, 0.04, 0.12] },
      { id: "stv_stock", name: "Báng gập polymer", exp: [0, -0.05, -0.86] },
      { id: "stv_magazine", name: "Hộp tiếp đạn cong (30 viên)", exp: [0, -0.88, 0.18] }
    ],
    k54: [
      { id: "k54_frame", name: "Thân súng & Tay nắm", exp: [0, 0, 0], off: [0, -0.12, -0.15] },
      { id: "k54_slide", name: "Khối khóa nòng (Thanh trượt)", exp: [0, 0.50, -0.58] },
      { id: "k54_barrel", name: "Nòng súng", exp: [0, 0.18, 0.78] },
      { id: "k54_spring", name: "Lò xo đẩy về & Cốt lò xo", exp: [0, -0.22, 0.68] },
      { id: "k54_magazine", name: "Hộp tiếp đạn (8 viên)", exp: [0, -0.86, -0.20] },
      { id: "k54_trigger", name: "Cò súng & Búa đập", exp: [0, -0.40, 0.14], off: [0, -0.05, 0.05] }
    ],
    b41: [
      { id: "b41_tube", name: "Thân ống phóng & Loa phụt", exp: [0, 0, 0] },
      { id: "b41_wood", name: "Ốp gỗ cách nhiệt", exp: [0, 0.56, -0.22] },
      { id: "b41_grip", name: "Tay nắm & Bộ phận cò", exp: [0, -0.68, 0.18] },
      { id: "b41_sight", name: "Kính ngắm quang học PGO-7", exp: [0.76, 0.48, 0.14] },
      { id: "b41_warhead", name: "Đầu đạn lõm xuyên giáp PG-7", exp: [0, 0, 1.18] },
      { id: "b41_booster", name: "Ống liều phóng & Cánh ổn định", exp: [0, 0, 0.64] }
    ],
    ckc: [
      { id: "ckc_barrel", name: "Nòng súng & Lê gập", exp: [0, 0.22, 0.85] },
      { id: "ckc_stock", name: "Thân gỗ & Báng súng", exp: [0, -0.32, -0.42] },
      { id: "ckc_receiver", name: "Hộp khóa nòng", exp: [0, 0, 0] },
      { id: "ckc_bolt", name: "Khóa nòng & Bệ khóa nòng", exp: [-0.42, 0.50, -0.42] },
      { id: "ckc_magazine", name: "Hộp tiếp đạn liền (10 viên)", exp: [0, -0.78, 0.14] }
    ],
    rpk: [
      { id: "rpk_barrel", name: "Nòng súng dài & Khối trích khí", exp: [0, 0.22, 0.85] },
      { id: "rpk_bipod", name: "Chân súng hai càng", exp: [0, -0.58, 0.68] },
      { id: "rpk_receiver", name: "Hộp khóa nòng & Tay nắm", exp: [0, 0, 0] },
      { id: "rpk_cover", name: "Nắp hộp khóa nòng & Thước ngắm", exp: [0, 0.78, -0.14] },
      { id: "rpk_stock", name: "Báng súng lớn", exp: [0, -0.05, -0.88] },
      { id: "rpk_magazine", name: "Hộp tiếp đạn 40 viên (hoặc trống 75 viên)", exp: [0, -0.88, 0.18] }
    ],
    pk127: [
      { id: "pk127_barrel", name: "Nòng súng 12,7mm & Loa giảm giật", exp: [0, 0.48, 0.88] },
      { id: "pk127_receiver", name: "Hộp khóa nòng & Tay nắm kép", exp: [0, 0.40, -0.42] },
      { id: "pk127_sight", name: "Kính ngắm phòng không vòng tròn", exp: [-0.58, 0.68, 0] },
      { id: "pk127_tripod", name: "Giá ba chân phòng không / bắn mặt đất", exp: [0, -0.58, 0] },
      { id: "pk127_ammo", name: "Hộp đạn 12,7×108 mm (50 viên)", exp: [0.68, 0.32, 0] }
    ]
  };

  function setupLoadedGltf(gltfScene, weaponId) {
    clearCurrentWeapon();
    const box = new THREE.Box3().setFromObject(gltfScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 2.65 / maxDim;
    gltfScene.scale.setScalar(scale);
    gltfScene.position.sub(center.multiplyScalar(scale));
    if (typeof setGltfTransform === "function") {
      setGltfTransform(scale, gltfScene.position);
    }

    const root = new THREE.Group();
    root.add(gltfScene);
    weaponRoot = root;
    scene.add(weaponRoot);
    weaponRoot.updateMatrixWorld(true);

    // Kiểm tra xem file .glb có phải mô hình đa bộ phận chuẩn từ Blender không
    const metaList = weaponId ? BLENDER_PART_MAP[weaponId] : null;
    const matchedNodes = [];
    if (metaList) {
      metaList.forEach((meta) => {
        const node = gltfScene.getObjectByName(meta.id);
        if (node) matchedNodes.push({ meta, node });
      });
    }

    if (metaList && matchedNodes.length >= Math.max(2, metaList.length - 1)) {
      // Đảm bảo các chi tiết tháo lắp chuẩn GDQP cũng nhận chạm Raycasting
      ["ak_tooltube", "ak_cleaning_rod", "ak_spring", "ak_spring_guide", "ak_upper_hg"].forEach((rawId) => {
        const rawNode = gltfScene.getObjectByName(rawId);
        if (rawNode) {
          rawNode.traverse((o) => {
            if (o.isMesh) {
              o.material = o.material ? o.material.clone() : cloneMat(MAT.steelDark);
              o.userData.partId = rawId;
              o.userData.partName = rawId;
            }
          });
        }
      });
      matchedNodes.forEach(({ meta, node }) => {
        node.userData.partId = meta.id;
        node.userData.partName = meta.name;
        node.traverse((obj) => {
          if (obj.isMesh) {
            obj.material = obj.material ? obj.material.clone() : cloneMat(MAT.steelDark);
            obj.userData.partId = meta.id;
            obj.userData.partName = meta.name;
          }
        });
        const nBox = new THREE.Box3().setFromObject(node);
        const wCenter = new THREE.Vector3();
        nBox.getCenter(wCenter);
        if (meta.off) {
          wCenter.x += meta.off[0] * scale;
          wCenter.y += meta.off[1] * scale;
          wCenter.z += meta.off[2] * scale;
        }
        const localAnchor = node.worldToLocal(wCenter.clone());
        partEntries.push({
          id: meta.id,
          name: meta.name,
          group: node,
          basePos: node.position.clone(),
          explodeVec: new THREE.Vector3(meta.exp[0] / scale, meta.exp[1] / scale, meta.exp[2] / scale),
          localAnchor: localAnchor,
          useGroupWorld: true,
          pinEl: null
        });
      });
      createPins();
      resetCamera();
      return;
    }

    // Trường hợp file .glb nhập ngoài tùy chỉnh
    const modelCenter = new THREE.Vector3(0, 0, 0);
    let idx = 1;
    gltfScene.traverse((obj) => {
      if (obj.isMesh) {
        obj.material = obj.material ? obj.material.clone() : cloneMat(MAT.steelDark);
        const mBox = new THREE.Box3().setFromObject(obj);
        const mCenter = new THREE.Vector3();
        mBox.getCenter(mCenter);
        const dir = mCenter.clone().sub(modelCenter);
        if (dir.lengthSq() < 0.001) {
          dir.set((idx % 3) - 1, 0.6, ((idx + 1) % 3) - 1);
        }
        dir.normalize().multiplyScalar(0.9 / scale);
        const pId = `custom_mesh_${idx}`;
        const pName = obj.name && obj.name.trim() ? obj.name.trim() : `Chi tiết ${idx}`;
        obj.userData.partId = pId;
        obj.userData.partName = pName;
        partEntries.push({
          id: pId,
          name: pName,
          group: obj,
          basePos: obj.position.clone(),
          explodeVec: dir,
          localAnchor: obj.worldToLocal(mCenter.clone()),
          useGroupWorld: true,
          pinEl: null
        });
        idx++;
      }
    });

    if (partEntries.length <= 20) {
      createPins();
    }
    resetCamera();
  }

  function resetCamera() {
    camera.position.set(-2.45, 1.10, 2.55);
    controls.target.set(0, 0, 0);
    controls.update();
  }

  // Raycasting khi chạm màn hình
  const raycaster = new THREE.Raycaster();
  const pointerDownPos = new THREE.Vector2();
  const pointer = new THREE.Vector2();

  renderer.domElement.addEventListener("pointerdown", (e) => {
    pointerDownPos.set(e.clientX, e.clientY);
  });

  renderer.domElement.addEventListener("pointerup", (e) => {
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (dist > 10 || !weaponRoot) return;

    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(weaponRoot.children, true);
    if (hits.length > 0) {
      const hitObj = hits[0].object;
      if (hitObj.userData && hitObj.userData.partId) {
        selectPartById(hitObj.userData.partId, true);
      }
    }
  });

  window.addEventListener("resize", () => {
    const w = container.clientWidth;
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  let lastFrameMs = performance.now();
  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
    lastFrameMs = now;
    if (typeof stepWeaponSim === "function") stepWeaponSim(dt);
    controls.update();
    renderer.render(scene, camera);
    updatePins();
  }
  animate();

  // ==================== MÔ PHỎNG LÊN ĐẠN, KHÓA AN TOÀN, BẮN & VĂNG VỎ ĐẠN ====================
  let activeWeaponId = "ak47";
  let simFxGroup = null;
  let simBullets = [];
  let simCasings = [];
  let simFlashes = [];
  const sim = {
    mode: "safe", // "safe" | "auto" | "semi"
    ammo: 30,
    maxAmmo: 30,
    chambered: false,
    coverOpen: false,
    rackAnim: 0,
    recoilAnim: 0,
    burstLeft: 0,
    burstDelay: 0,
    selectorTargetRot: -0.14
  };

  // Biến đổi chính xác tọa độ tâm nòng & cửa hất vỏ từ Blender sang weaponRoot (khớp 100% sau auto-scale/center!)
  let gltfScale = 1.0;
  const gltfOffset = new THREE.Vector3(0, 0, 0);
  function setGltfTransform(s, pos) {
    gltfScale = s;
    gltfOffset.copy(pos);
  }
  function toRootLocal(blPt) {
    return [
      blPt[0] * gltfScale + gltfOffset.x,
      blPt[1] * gltfScale + gltfOffset.y,
      blPt[2] * gltfScale + gltfOffset.z
    ];
  }

  // Tọa độ chính xác trong hệ trục Blender đã xuất (X = -right, Y = up, Z = +fwd)
  const SIM_SPECS = {
    ak47:   { maxAmmo: 30, bolt: "ak_bolt",   spring: "ak_spring", cover: "ak_cover",   selector: "ak_selector",  muzzle: [0, 0.055, 1.73], eject: [-0.062, 0.075, 0.02], boltDist: 0.19 },
    stv215: { maxAmmo: 30, bolt: "stv_bolt",  spring: null,        cover: "stv_cover",  selector: null,           muzzle: [0, 0.055, 1.33], eject: [-0.062, 0.075, 0.02], boltDist: 0.18 },
    rpk:    { maxAmmo: 40, bolt: null,        spring: null,        cover: "rpk_cover",  selector: "rpk_selector", muzzle: [0, 0.055, 1.96], eject: [-0.062, 0.075, 0.02], boltDist: 0.16 },
    k54:    { maxAmmo: 8,  bolt: "k54_slide", spring: null,        cover: null,         selector: null,           muzzle: [0, 0.145, 0.62], eject: [-0.060, 0.165, 0.04], boltDist: 0.16 },
    ckc:    { maxAmmo: 10, bolt: "ckc_bolt",  spring: null,        cover: null,         selector: null,           muzzle: [0, 0.055, 1.62], eject: [-0.056, 0.115, 0.02], boltDist: 0.18 },
    pk127:  { maxAmmo: 50, bolt: null,        spring: null,        cover: null,         selector: null,           muzzle: [0, 0.450, 2.05], eject: [-0.110, 0.450, -0.10], boltDist: 0.14 },
    b41:    { maxAmmo: 1,  bolt: null,        spring: null,        cover: null,         selector: null,           muzzle: [0, 0.050, 1.08], backblast: [0, 0.050, -1.32], isRocket: true, rocketParts: ["b41_warhead", "b41_booster"] }
  };

  let simModeVisualOnly = false;
  let activeSection = "";
  let sectionTime = 0;
  let simXrayOn = false;
  let simSpeedMul = 1.0;

  function setStatusPill(text) {
    const el = document.getElementById("status-pill");
    if (!el) return;
    if (simModeVisualOnly) {
      el.style.display = "none";
      return;
    }
    el.style.display = "";
    el.textContent = text;
  }

  function setXrayVisual(enabled) {
    simXrayOn = Boolean(enabled);
    if (!weaponRoot) return;
    const shellIds = ["ak_receiver", "ak_handguard", "stv_receiver", "stv_cover", "rpk_receiver", "rpk_cover", "k54_slide", "ckc_receiver"];
    const coverIds = ["ak_cover"];
    partEntries.forEach((e) => {
      const isCover = coverIds.indexOf(e.id) >= 0;
      const isShell = shellIds.indexOf(e.id) >= 0;
      if (isCover || isShell) {
        e.group.traverse((obj) => {
          if (obj.isMesh && obj.material) {
            obj.material.transparent = simXrayOn;
            obj.material.opacity = simXrayOn ? (isCover ? 0.10 : 0.22) : 1.0;
            obj.material.depthWrite = !simXrayOn;
            obj.material.needsUpdate = true;
          }
        });
      }
    });
  }

  function stopVisualSection() {
    activeSection = "";
    sectionTime = 0;
    simModeVisualOnly = false;
    simSpeedMul = 1.0;
    sim.burstLeft = 0;
    controls.autoRotate = false;
    setXrayVisual(false);
    const sp = SIM_SPECS[activeWeaponId];
    if (sp && sp.cover && weaponRoot) {
      const c = weaponRoot.getObjectByName(sp.cover);
      if (c) c.visible = true;
    }
    if (sp && sp.spring && weaponRoot) {
      const spr = weaponRoot.getObjectByName(sp.spring);
      if (spr) spr.scale.z = 1;
    }
    sim.coverOpen = false;
    explodeFactor = 0;
    partEntries.forEach((e) => {
      e.group.position.copy(e.basePos);
      e.group.rotation.set(0, 0, 0);
    });
    if (sp && sp.rocketParts && weaponRoot) {
      sp.rocketParts.forEach((rn) => {
        const nd = weaponRoot.getObjectByName(rn);
        if (nd) nd.visible = true;
      });
    }
    if (weaponRoot) {
      ["ak_spring", "ak_spring_guide", "ak_cleaning_rod", "ak_upper_hg", "ak_tooltube"].forEach((nm) => {
        const nd = weaponRoot.getObjectByName(nm);
        if (nd) {
          if (nd.userData._origPos) nd.position.copy(nd.userData._origPos);
          nd.rotation.set(0, 0, 0);
        }
      });
    }
    const el = document.getElementById("status-pill");
    if (el) el.style.display = "";
  }

  function easeInOut(t) {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  }

  // Kịch bản THÁO LẮP THÔNG THƯỜNG đúng 7 bước GDQP (tham chiếu tramgdqp.com/ThaoLapAKSo/)
  // Khi tháo ra, từng bộ phận đặt gọn xuống TẤM THẢM XANH TRÊN BÀN từ PHẢI qua TRÁI
  const FIELD_STRIP_STEPS = {
    ak47: [
      { id: "ak_magazine",     step: 1, mid: [0, -0.22, 0.14], end: [-0.62, -0.34, 1.15], rotX: -0.22 }, // B1: Hộp tiếp đạn
      { id: "ak_tooltube",     step: 2, mid: [0, 0, -0.22],    end: [-0.62, -0.60, 0.72], rotX: 0.0, isRawNode: true }, // B2: Ống phụ tùng
      { id: "ak_cleaning_rod", step: 3, mid: [0, -0.04, 0.35], end: [-0.62, -0.76, 0.30], rotX: 0.0, isRawNode: true }, // B3: Thông nòng
      { id: "ak_cover",        step: 4, mid: [0, 0.18, -0.08], end: [-0.62, -0.82, -0.10], rotX: 0.0 }, // B4: Nắp hộp khóa nòng
      { id: "ak_spring",       step: 5, mid: [0, 0.14, -0.08], end: [-0.62, -0.80, -0.52], rotX: 0.0, isRawNode: true }, // B5: Lò xo đẩy về
      { id: "ak_spring_guide", step: 5, mid: [0, 0.14, -0.08], end: [-0.62, -0.80, -0.52], rotX: 0.0, isRawNode: true }, // B5b: Cốt dẫn lò xo
      { id: "ak_bolt",         step: 6, mid: [0, 0.10, -0.26], end: [-0.62, -0.80, -0.92], rotX: 0.0 }, // B6: Bệ khóa nòng
      { id: "ak_upper_hg",     step: 7, mid: [0, 0.14, 0.04],  end: [-0.62, -0.84, -1.25], rotX: 0.0, isRawNode: true }  // B7: Ống dẫn thoi & ốp lót tay trên
    ],
    stv215: [
      { id: "stv_magazine",  mid: [0, -0.22, 0.14], end: [0, -0.58, 0.24], rotX: -0.20 },
      { id: "stv_cover",     mid: [0, 0.14, -0.06], end: [0, 0.36, -0.22], rotX: -0.14 },
      { id: "stv_bolt",      mid: [0, 0.04, -0.26], end: [0, 0.42, -0.44], rotX: -0.08 },
      { id: "stv_handguard", mid: [0, 0.12, 0.04],  end: [0, 0.32, 0.16],  rotX: 0.10 }
    ],
    k54: [
      { id: "k54_magazine", mid: [0, -0.28, -0.06], end: [0, -0.66, -0.16], rotX: 0.0 },
      { id: "k54_slide",    mid: [0, 0.0, 0.28],    end: [0, 0.34, 0.42],   rotX: 0.0 },
      { id: "k54_spring",   mid: [0, -0.08, 0.26],  end: [0, -0.22, 0.62],  rotX: 0.0 },
      { id: "k54_barrel",   mid: [0, 0.10, 0.24],   end: [0, 0.22, 0.72],   rotX: 0.0 }
    ],
    b41: [
      { id: "b41_warhead", mid: [0, 0, 0.48],     end: [0, 0, 1.05],     rotX: 0.0 },
      { id: "b41_booster", mid: [0, 0, 0.28],     end: [0, 0, 0.62],     rotX: 0.0 },
      { id: "b41_sight",   mid: [0.28, 0.06, 0],  end: [0.68, 0.28, 0.06], rotX: 0.0 }
    ],
    ckc: [
      { id: "ckc_magazine", mid: [0, -0.26, 0.08], end: [0, -0.52, 0.16], rotX: -0.20 },
      { id: "ckc_bolt",     mid: [0, 0.04, -0.22], end: [0, 0.38, -0.38], rotX: -0.08 }
    ],
    rpk: [
      { id: "rpk_magazine", mid: [0, -0.22, 0.14], end: [0, -0.62, 0.26], rotX: -0.22 },
      { id: "rpk_cover",    mid: [0, 0.14, -0.08], end: [0, 0.36, -0.24], rotX: -0.15 },
      { id: "rpk_bipod",    mid: [0, -0.24, 0.08], end: [0, -0.48, 0.22], rotX: 0.0 }
    ],
    pk127: [
      { id: "pk127_ammo",   mid: [0.24, 0.04, 0], end: [0.62, 0.14, 0],  rotX: 0.0 },
      { id: "pk127_sight",  mid: [-0.18, 0.18, 0],end: [-0.46, 0.44, 0], rotX: 0.0 },
      { id: "pk127_barrel", mid: [0, 0, 0.35],    end: [0, 0.10, 0.78],  rotX: 0.0 }
    ]
  };

  function applyFieldStripStep(step, factor) {
    let targetObj = null;
    let basePos = null;
    if (step.isRawNode) {
      targetObj = weaponRoot && weaponRoot.getObjectByName(step.id);
      if (!targetObj) return;
      if (!targetObj.userData._origPos) targetObj.userData._origPos = targetObj.position.clone();
      basePos = targetObj.userData._origPos;
    } else {
      const entry = partEntries.find((e) => e.id === step.id);
      if (!entry) return;
      targetObj = entry.group;
      basePos = entry.basePos;
    }
    const f = easeInOut(factor);
    let dx = 0, dy = 0, dz = 0, rx = 0;
    if (f <= 0.45) {
      const t = f / 0.45;
      dx = step.mid[0] * t; dy = step.mid[1] * t; dz = step.mid[2] * t;
      rx = (step.rotX || 0) * t;
    } else {
      const t = (f - 0.45) / 0.55;
      dx = step.mid[0] + (step.end[0] - step.mid[0]) * t;
      dy = step.mid[1] + (step.end[1] - step.mid[1]) * t;
      dz = step.mid[2] + (step.end[2] - step.mid[2]) * t;
      rx = (step.rotX || 0) * (1 - t * 0.35);
    }
    targetObj.position.set(basePos.x + dx, basePos.y + dy, basePos.z + dz);
    targetObj.rotation.x = rx;
  }

  // ==================== BÀN TAY ẢO 3D CÓ KHỚP NGÓN (THÁO LẮP, GẠT KHÓA, LÊN ĐẠN) ====================
  let virtualHand = null;
  let handFingers = [];
  let handThumb = null;
  let handEnabled = true;

  function ensureVirtualHand() {
    if (virtualHand) return virtualHand;
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xe6bf9f,
      roughness: 0.58,
      metalness: 0.04,
      transparent: true,
      opacity: 0.84
    });
    const cuffMat = new THREE.MeshStandardMaterial({
      color: 0x3f5432,
      roughness: 0.78,
      metalness: 0.02,
      transparent: true,
      opacity: 0.90
    });
    // Cổ tay / tay áo quân phục
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.092, 0.30, 14), cuffMat);
    wrist.rotation.z = Math.PI / 2;
    wrist.position.set(-0.26, 0, 0);
    g.add(wrist);

    // Lòng bàn tay
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.068, 0.19), skinMat);
    palm.position.set(-0.04, 0, 0);
    g.add(palm);

    // 4 ngón tay có khớp gập khi nắm bộ phận
    handFingers = [];
    const fZ = [-0.072, -0.024, 0.024, 0.072];
    const fLen = [0.125, 0.14, 0.132, 0.108];
    for (let i = 0; i < 4; i++) {
      const fPivot = new THREE.Group();
      fPivot.position.set(0.05, 0.01, fZ[i]);
      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, fLen[i], 8), skinMat);
      seg1.rotation.z = Math.PI / 2;
      seg1.position.set(fLen[i] / 2, 0, 0);
      fPivot.add(seg1);
      g.add(fPivot);
      handFingers.push(fPivot);
    }

    // Ngón cái
    const tPivot = new THREE.Group();
    tPivot.position.set(-0.02, -0.015, 0.105);
    const tMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.115, 8), skinMat);
    tMesh.rotation.x = Math.PI / 2;
    tMesh.position.set(0.03, 0, 0.05);
    tPivot.add(tMesh);
    g.add(tPivot);
    handThumb = tPivot;

    g.visible = false;
    g.scale.setScalar(0.82);
    scene.add(g);
    virtualHand = g;
    return g;
  }

  const _handTargetVec = new THREE.Vector3();
  const _handBox = new THREE.Box3();
  function updateVirtualHand(targetWorldPos, gripAmount, show, dt) {
    const h = ensureVirtualHand();
    if (!handEnabled || !show || !targetWorldPos) {
      h.visible = false;
      return;
    }
    h.visible = true;
    // Đặt bàn tay tiếp cận từ BÊN PHẢI súng (-X trong Three.js) để không che tầm nhìn camera
    const goalX = targetWorldPos.x - 0.16;
    const goalY = targetWorldPos.y + 0.06;
    const goalZ = targetWorldPos.z;
    const lerpK = Math.min(1, dt * 12);
    h.position.x += (goalX - h.position.x) * lerpK;
    h.position.y += (goalY - h.position.y) * lerpK;
    h.position.z += (goalZ - h.position.z) * lerpK;
    // Nghiêng nhẹ cổ tay cho tự nhiên khi nắm giữ
    h.rotation.z = -0.18 - gripAmount * 0.14;
    // Gập các ngón tay khi nắm (gripAmount = 1 -> gập nắm chặt)
    const bend = -gripAmount * 0.95;
    handFingers.forEach((fp) => { fp.rotation.z = bend; });
    if (handThumb) handThumb.rotation.y = gripAmount * 0.55;
  }

  function getStepWorldCenter(step) {
    if (!weaponRoot || !step) return null;
    const node = weaponRoot.getObjectByName(step.id);
    if (!node) return null;
    node.updateMatrixWorld(true);
    _handBox.setFromObject(node);
    _handBox.getCenter(_handTargetVec);
    return _handTargetVec.clone();
  }

  function playVisualSectionInternal(secKey) {
    stopVisualSection();
    if (!secKey) return;
    activeSection = secKey;
    sectionTime = 0;
    simModeVisualOnly = true;
    showPins = (secKey === "cautao");
    const el = document.getElementById("status-pill");
    if (el) el.style.display = "none";

    const sp = SIM_SPECS[activeWeaponId] || SIM_SPECS.ak47;
    sim.ammo = sp.maxAmmo;
    sim.chambered = true;

    if (secKey === "cautao") {
      // Mục 1: Cấu tạo — tách nhẹ các cụm và xoay 360° trực quan
      camera.position.set(-2.7, 1.15, 2.75);
      controls.target.set(0, 0, 0);
      controls.autoRotate = true;
      controls.autoRotateSpeed = 1.6;
    } else if (secKey === "thaolap") {
      // Mục 2: Tháo lắp — góc nhìn bàn huấn luyện xanh lá đặt gọn từ phải qua trái
      camera.position.set(-3.05, 1.48, 0.25);
      controls.target.set(-0.22, -0.30, 0);
    } else if (secKey === "khoaat") {
      // Mục 3: Khóa an toàn — phóng cận mặt phải hộp khóa nòng, gạt 3 nấc
      camera.position.set(-1.35, 0.32, -0.05);
      controls.target.set(0, 0.04, -0.18);
    } else if (secKey === "lendan") {
      // Mục 4: Lên đạn — phóng cận bệ khóa nòng mặt phải, kéo lùi & nhả lên đạn
      camera.position.set(-1.65, 0.45, 0.25);
      controls.target.set(0, 0.05, -0.05);
      setFireModeInternal("semi");
      sim.rackAnim = 1.0;
    } else if (secKey === "phatmot") {
      // Mục 5: Bắn phát một — góc nghiêng phải thấy đầu nòng + đạn bay + vỏ đạn văng
      camera.position.set(-2.55, 0.72, 1.85);
      controls.target.set(0, 0.05, 0.42);
      simSpeedMul = 0.55;
      setFireModeInternal("semi");
      executeSingleShot();
    } else if (secKey === "lienthanh") {
      // Mục 6: Bắn liên thanh — góc nghiêng phải thấy loạt đạn bay & vỏ đạn liên tục
      camera.position.set(-2.65, 0.78, 1.95);
      controls.target.set(0, 0.05, 0.42);
      setFireModeInternal("auto");
      sim.burstLeft = Math.min(6, sim.ammo);
      sim.burstDelay = 0.05;
    } else if (secKey === "xray") {
      // Mục 7: Nguyên lý bên trong (X-Ray Slow-Motion) — nhìn rõ bệ khóa nòng lùi & lò xo NÉN gọn trong hộp khóa nòng
      camera.position.set(-1.45, 0.42, 0.10);
      controls.target.set(0, 0.06, -0.05);
      setXrayVisual(true);
      simSpeedMul = 0.25;
      setFireModeInternal("semi");
      executeSingleShot();
    }
    controls.update();
  }

  function clearSimFx() {
    if (simFxGroup && simFxGroup.parent) {
      simFxGroup.parent.remove(simFxGroup);
      disposeObject3D(simFxGroup);
    }
    simFxGroup = null;
    simBullets = [];
    simCasings = [];
    simFlashes = [];
  }

  function ensureFx() {
    if (!simFxGroup && weaponRoot) {
      simFxGroup = new THREE.Group();
      weaponRoot.add(simFxGroup);
    }
    return simFxGroup;
  }

  function resetSimForWeapon(wId) {
    activeWeaponId = wId || "ak47";
    clearSimFx();
    const sp = SIM_SPECS[activeWeaponId] || SIM_SPECS.ak47;
    sim.mode = "safe";
    sim.maxAmmo = sp.maxAmmo;
    sim.ammo = sp.maxAmmo;
    sim.chambered = false;
    sim.coverOpen = false;
    sim.rackAnim = 0;
    sim.recoilAnim = 0;
    sim.burstLeft = 0;
    sim.burstDelay = 0;
    sim.selectorTargetRot = -0.14;
    applySelectorImmediate();
    setStatusPill("🔒 Khóa an toàn • " + sim.ammo + "/" + sim.maxAmmo + " viên");
  }

  function applySelectorImmediate() {
    const sp = SIM_SPECS[activeWeaponId];
    if (!sp || !sp.selector || !weaponRoot) return;
    const sel = weaponRoot.getObjectByName(sp.selector);
    if (sel) sel.rotation.x = sim.selectorTargetRot;
  }

  function setFireModeInternal(mode) {
    sim.mode = mode;
    if (mode === "safe") {
      sim.selectorTargetRot = -0.14; // Nấc trên cùng: Khóa an toàn
      sim.burstLeft = 0;
      setStatusPill("🔒 Đã đóng KHÓA AN TOÀN (chắn rãnh khóa nòng) • " + sim.ammo + "/" + sim.maxAmmo);
    } else if (mode === "auto") {
      sim.selectorTargetRot = 0.08; // Nấc giữa: Liên thanh
      setStatusPill("🔥 Nấc giữa: LIÊN THANH • " + (sim.chambered ? "Đã lên đạn" : "Chưa lên đạn") + " (" + sim.ammo + "/" + sim.maxAmmo + ")");
    } else {
      sim.selectorTargetRot = 0.24; // Nấc dưới cùng: Phát một
      setStatusPill("1️⃣ Nấc dưới: PHÁT MỘT • " + (sim.chambered ? "Đã lên đạn" : "Chưa lên đạn") + " (" + sim.ammo + "/" + sim.maxAmmo + ")");
    }
  }

  function rackBoltInternal() {
    if (sim.mode === "safe") {
      setStatusPill("⚠️ Đang đóng KHÓA AN TOÀN! Hãy gạt xuống nấc Liên thanh hoặc Phát một trước.");
      return;
    }
    if (sim.ammo <= 0) {
      setStatusPill("⚠️ Hết đạn! Hãy bấm Nạp đạn mới trước khi lên đạn.");
      return;
    }
    sim.rackAnim = 1.0;
    sim.chambered = true;
    setStatusPill("↩ Đang kéo bệ khóa nòng lên đạn... Sẵn sàng bắn! (" + sim.ammo + "/" + sim.maxAmmo + ")");
  }

  function spawnMuzzleFlash(pos, colorHex, radius) {
    const fx = ensureFx();
    if (!fx) return;
    // Chớp lửa đầu nòng dạng tia nón sắc nét thay vì khối cầu mờ khổng lồ
    const r = radius || 0.075;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r * 0.72, r * 3.1, 8),
      new THREE.MeshBasicMaterial({ color: colorHex || 0xffc107, transparent: true, opacity: 0.95 })
    );
    cone.rotation.x = Math.PI / 2;
    cone.position.set(pos[0], pos[1], pos[2] + r * 1.45);
    cone.userData = { life: 0.085, maxLife: 0.085, grow: 0.45 };
    fx.add(cone);
    simFlashes.push(cone);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.45, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfffde7, transparent: true, opacity: 0.98 })
    );
    core.position.set(pos[0], pos[1], pos[2] + r * 0.3);
    core.userData = { life: 0.07, maxLife: 0.07, grow: 0.3 };
    fx.add(core);
    simFlashes.push(core);
  }

  function spawnBullet(pos, isRocket) {
    const fx = ensureFx();
    if (!fx) return;
    if (isRocket) {
      // Đầu đạn chống tăng PG-7 bay thẳng dọc trục ống phóng B41
      const rg = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.055, 0.28, 16),
        new THREE.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.55, metalness: 0.2 })
      );
      body.rotation.x = Math.PI / 2;
      body.position.z = 0.06;
      rg.add(body);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.30, 16),
        new THREE.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.55, metalness: 0.2 })
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.z = 0.35;
      rg.add(cone);
      const tail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.42, 12),
        new THREE.MeshStandardMaterial({ color: 0xc99626, roughness: 0.35, metalness: 0.7 })
      );
      tail.rotation.x = Math.PI / 2;
      tail.position.z = -0.25;
      rg.add(tail);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.32, 10),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 })
      );
      flame.rotation.x = -Math.PI / 2;
      flame.position.z = -0.60;
      rg.add(flame);
      rg.scale.setScalar(gltfScale);
      rg.position.set(pos[0], pos[1], pos[2]);
      rg.userData = { velZ: 6.2, life: 1.15 };
      fx.add(rg);
      simBullets.push(rg);
      return;
    }
    const geo = new THREE.CylinderGeometry(0.011 * gltfScale, 0.013 * gltfScale, 0.14 * gltfScale, 10);
    const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const b = new THREE.Mesh(geo, mat);
    b.rotation.x = Math.PI / 2;
    b.position.set(pos[0], pos[1], pos[2]);
    b.userData = { velZ: 12.0, life: 0.85 };
    fx.add(b);
    simBullets.push(b);
  }

  function spawnBrassCasing(pos) {
    const fx = ensureFx();
    if (!fx) return;
    const c = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013 * gltfScale, 0.015 * gltfScale, 0.085 * gltfScale, 8),
      MAT.brass.clone()
    );
    c.position.set(pos[0], pos[1], pos[2]);
    // Hất vỏ đạn sang BÊN PHẢI xạ thủ (-X trong Three.js), văng cao & ra xa khỏi tay cầm/băng đạn
    c.userData = {
      vel: new THREE.Vector3(-(1.55 + Math.random() * 0.45), 1.45 + Math.random() * 0.35, 0.08 + Math.random() * 0.25),
      rot: new THREE.Vector3(10, 8, 12),
      life: 1.4
    };
    fx.add(c);
    simCasings.push(c);
  }

  function executeSingleShot() {
    const sp = SIM_SPECS[activeWeaponId] || SIM_SPECS.ak47;
    if (sim.ammo <= 0) {
      sim.burstLeft = 0;
      setStatusPill("⚠️ Hết đạn (0/" + sim.maxAmmo + ") — Bấm Nạp đạn!");
      return;
    }
    sim.ammo = Math.max(0, sim.ammo - 1);
    sim.recoilAnim = 1.0;
    const muzzlePt = toRootLocal(sp.muzzle);
    spawnMuzzleFlash(muzzlePt, sp.isRocket ? 0xf97316 : 0xfbc02d, sp.isRocket ? 0.14 : 0.068);
    if (sp.backblast) spawnMuzzleFlash(toRootLocal(sp.backblast), 0xfef08a, 0.22);
    if (sp.isRocket && sp.rocketParts && weaponRoot) {
      // Ẩn đầu đạn gắn trên ống phóng khi quả đạn bay đi!
      sp.rocketParts.forEach((rn) => {
        const nd = weaponRoot.getObjectByName(rn);
        if (nd) nd.visible = false;
      });
    }
    spawnBullet(muzzlePt, Boolean(sp.isRocket));
    if (sp.eject && !sp.isRocket) spawnBrassCasing(toRootLocal(sp.eject));
    setStatusPill("💥 Đã bắn! Đạn bay ra & hất vỏ sang phải • Còn " + sim.ammo + "/" + sim.maxAmmo);
  }

  function fireShotInternal() {
    if (sim.mode === "safe") {
      setStatusPill("🔒 Không thể bóp cò — Đang đóng KHÓA AN TOÀN!");
      return;
    }
    if (!sim.chambered) {
      setStatusPill("⚠️ Chưa lên đạn! Hãy bấm 'Lên đạn' để nạp viên đầu tiên vào buồng.");
      return;
    }
    if (sim.ammo <= 0) {
      setStatusPill("⚠️ Hết đạn (0/" + sim.maxAmmo + ") — Hãy bấm 'Nạp đạn'!");
      return;
    }
    if (sim.mode === "auto") {
      sim.burstLeft = Math.min(3, sim.ammo);
      sim.burstDelay = 0;
    } else {
      executeSingleShot();
    }
  }

  function reloadMagInternal() {
    const sp = SIM_SPECS[activeWeaponId] || SIM_SPECS.ak47;
    sim.ammo = sp.maxAmmo;
    sim.chambered = false;
    sim.burstLeft = 0;
    setStatusPill("🔄 Đã nạp hộp tiếp đạn mới (" + sim.ammo + "/" + sim.maxAmmo + ") — Bấm Lên đạn để bắn");
  }

  function toggleCoverInternal() {
    const sp = SIM_SPECS[activeWeaponId];
    if (!sp || !sp.cover || !weaponRoot) return;
    const node = weaponRoot.getObjectByName(sp.cover);
    if (!node) return;
    sim.coverOpen = !sim.coverOpen;
    node.visible = !sim.coverOpen;
    setStatusPill(sim.coverOpen ? "🔓 Đã mở nắp hộp khóa nòng (nhìn rõ bệ khóa nòng & lò xo)" : "🔒 Đã đóng nắp hộp khóa nòng");
  }

  function stepWeaponSim(rawDt) {
    if (!weaponRoot) return;
    const dt = rawDt * simSpeedMul;
    const sp = SIM_SPECS[activeWeaponId];

    // Điều khiển hoạt ảnh thuần hình ảnh theo từng mục
    if (activeSection) {
      sectionTime += rawDt;
      if (activeSection === "cautao") {
        const f = Math.min(0.85, sectionTime * 0.45);
        explodeFactor = f;
        partEntries.forEach((e) => e.group.position.copy(e.basePos).addScaledVector(e.explodeVec, f));
      } else if (activeSection === "thaolap") {
        // Tháo lắp đúng 7 bước chuẩn GDQP CÓ BÀN TAY ẢO 3D cầm nắm & đặt xuống thảm xanh
        const steps = FIELD_STRIP_STEPS[activeWeaponId] || FIELD_STRIP_STEPS.ak47;
        const cyc = sectionTime % 17.0;
        const maxStep = steps.reduce((m, st, idx) => Math.max(m, st.step || (idx + 1)), 1);
        let activeHandStep = null;
        let handGrip = 0.2;
        steps.forEach((st, idx) => {
          const sNum = st.step || (idx + 1);
          const sIdx = sNum - 1;
          const stepDur = 0.90;
          const tOut = (sIdx / maxStep) * 6.8;
          const tIn = 9.5 + ((maxStep - 1 - sIdx) / maxStep) * 6.2;
          let factor = 0;
          if (cyc >= tOut && cyc < 9.5) {
            factor = Math.min(1, (cyc - tOut) / stepDur);
            if (cyc <= tOut + stepDur + 0.15) {
              activeHandStep = st;
              handGrip = factor < 0.95 ? 0.92 : 0.18;
            }
          } else if (cyc >= 9.5) {
            factor = Math.max(0, 1 - Math.max(0, cyc - tIn) / stepDur);
            if (cyc >= tIn - 0.1 && cyc <= tIn + stepDur + 0.15) {
              activeHandStep = st;
              handGrip = factor > 0.05 ? 0.92 : 0.18;
            }
          }
          applyFieldStripStep(st, factor);
        });
        updateVirtualHand(activeHandStep ? getStepWorldCenter(activeHandStep) : null, handGrip, Boolean(activeHandStep), rawDt);
      } else if (activeSection === "khoaat") {
        // Gạt tuần hoàn 3 nấc mỗi 1.5s: Khóa AT -> Liên thanh -> Phát một kèm bàn tay ảo
        const slot = Math.floor(sectionTime / 1.5) % 3;
        sim.selectorTargetRot = slot === 0 ? -0.14 : (slot === 1 ? 0.08 : 0.24);
        const selNode = sp && sp.selector && weaponRoot ? weaponRoot.getObjectByName(sp.selector) : null;
        if (selNode) {
          selNode.updateMatrixWorld(true);
          _handBox.setFromObject(selNode);
          _handBox.getCenter(_handTargetVec);
          updateVirtualHand(_handTargetVec.clone(), 0.78, true, rawDt);
        } else {
          updateVirtualHand(null, 0, false, rawDt);
        }
      } else if (activeSection === "lendan") {
        if (sim.rackAnim <= 0 && sectionTime > 1.8) {
          sectionTime = 0;
          sim.rackAnim = 1.0;
        }
        const boltNode = sp && sp.bolt && weaponRoot ? weaponRoot.getObjectByName(sp.bolt) : null;
        if (boltNode) {
          boltNode.updateMatrixWorld(true);
          _handBox.setFromObject(boltNode);
          _handBox.getCenter(_handTargetVec);
          _handTargetVec.x -= 0.08;
          updateVirtualHand(_handTargetVec.clone(), sim.rackAnim > 0.05 ? 0.95 : 0.25, true, rawDt);
        } else {
          updateVirtualHand(null, 0, false, rawDt);
        }
      } else if (activeSection === "phatmot" || activeSection === "xray") {
        updateVirtualHand(null, 0, false, rawDt);
        const period = activeSection === "xray" ? 2.4 : 1.7;
        // Với B41: hiện lại đạn trên ống phóng trước lượt bắn kế tiếp 0.45s
        if (sp && sp.isRocket && sp.rocketParts && weaponRoot && sectionTime >= period - 0.45 && sectionTime < period) {
          sp.rocketParts.forEach((rn) => {
            const nd = weaponRoot.getObjectByName(rn);
            if (nd) nd.visible = true;
          });
        }
        if (sectionTime >= period) {
          sectionTime = 0;
          if (sim.ammo <= 1) sim.ammo = sp ? sp.maxAmmo : 30;
          executeSingleShot();
        }
      } else if (activeSection === "lienthanh") {
        updateVirtualHand(null, 0, false, rawDt);
        if (sim.burstLeft <= 0 && sectionTime >= 2.1) {
          sectionTime = 0;
          if (sim.ammo < 6) sim.ammo = sp ? sp.maxAmmo : 30;
          sim.burstLeft = 6;
          sim.burstDelay = 0.05;
        }
      } else {
        updateVirtualHand(null, 0, false, rawDt);
      }
    }

    if (practice.active) {
      if (practice.phase !== "done") {
        const prevSec = Math.floor(practice.elapsed);
        practice.elapsed += rawDt;
        if (Math.floor(practice.elapsed) !== prevSec) notifyPracticeUi();
      }
      const steps = FIELD_STRIP_STEPS[activeWeaponId] || FIELD_STRIP_STEPS.ak47;
      let movingStep = null;
      steps.forEach((st, idx) => {
        const sNum = st.step || (idx + 1);
        const a = practice.anims[sNum];
        if (!a) return;
        if (Math.abs(a.cur - a.target) > 0.004) {
          a.cur += (a.target - a.cur) * Math.min(1, rawDt * 4.5);
          movingStep = st;
        } else {
          a.cur = a.target;
        }
        applyFieldStripStep(st, a.cur);
      });
      if (movingStep) {
        updateVirtualHand(getStepWorldCenter(movingStep), 0.92, true, rawDt);
      } else if (!activeSection) {
        updateVirtualHand(null, 0, false, rawDt);
      }
      if (practice.wrongTimer > 0) {
        practice.wrongTimer -= rawDt;
        if (practice.wrongTimer <= 0 && practice.wrongNode) {
          flashObject(practice.wrongNode, 0x000000, 0);
          practice.wrongNode = null;
        }
      }
      if (practice.hintTimer > 0) {
        practice.hintTimer -= rawDt;
        const expectedStep = practice.phase === "disasm" ? practice.stepIdx : (practice.maxStep + 1 - practice.stepIdx);
        const pulse = 0.45 + 0.4 * Math.sin(practice.hintTimer * 12);
        steps.forEach((st, idx) => {
          if ((st.step || (idx + 1)) === expectedStep) {
            flashObject(st.id, 0xfbc02d, practice.hintTimer > 0 ? pulse : 0);
          }
        });
        if (practice.hintTimer <= 0) clearAllPracticeHighlights();
      }
    }

    // Xoay cần định cách bắn mượt giữa 3 nấc (An toàn / Liên thanh / Phát một)
    if (sp && sp.selector) {
      const sel = weaponRoot.getObjectByName(sp.selector);
      if (sel) {
        sel.rotation.x += (sim.selectorTargetRot - sel.rotation.x) * Math.min(1, dt * 14);
      }
    }

    // Bắn loạt 3 viên ở chế độ Liên thanh
    if (sim.burstLeft > 0) {
      sim.burstDelay -= dt;
      if (sim.burstDelay <= 0) {
        executeSingleShot();
        sim.burstLeft--;
        sim.burstDelay = 0.13;
      }
    }

    // Hoạt ảnh kéo bệ khóa nòng (GIỮ gọn trong hộp khóa nòng) & NÉN lò xo đẩy về tại vách sau
    if (sp && sp.bolt) {
      const bEntry = partEntries.find((e) => e.id === sp.bolt);
      let offsetZ = 0;
      if (sim.rackAnim > 0) {
        sim.rackAnim = Math.max(0, sim.rackAnim - dt * 2.2);
        offsetZ = -Math.sin(sim.rackAnim * Math.PI) * (sp.boltDist || 0.19);
      } else if (sim.recoilAnim > 0) {
        sim.recoilAnim = Math.max(0, sim.recoilAnim - dt * 8.5);
        offsetZ = -Math.sin(sim.recoilAnim * Math.PI) * (sp.boltDist || 0.19);
      }
      if (bEntry) {
        bEntry.group.position.copy(bEntry.basePos).addScaledVector(bEntry.explodeVec, explodeFactor);
        bEntry.group.position.z += offsetZ;
      }
      if (sp.spring && weaponRoot) {
        const spr = weaponRoot.getObjectByName(sp.spring);
        if (spr) {
          // Lò xo neo tại vách sau (-0.51), chỉ nén lại khi bệ khóa nòng lùi — TUYỆT ĐỐI không lòi ra ngoài báng!
          spr.scale.z = Math.max(0.35, 1 + offsetZ / 0.34);
        }
      }
    }

    // Cập nhật đầu đạn bay khỏi nòng (+Z)
    for (let i = simBullets.length - 1; i >= 0; i--) {
      const b = simBullets[i];
      b.position.z += b.userData.velZ * dt;
      b.userData.life -= dt;
      if (b.userData.life <= 0) {
        if (b.parent) b.parent.remove(b);
        simBullets.splice(i, 1);
      }
    }

    // Cập nhật vỏ đạn đồng văng sang phải (-X) & rơi xuống
    for (let i = simCasings.length - 1; i >= 0; i--) {
      const c = simCasings[i];
      c.position.addScaledVector(c.userData.vel, dt);
      c.userData.vel.y -= 5.2 * dt;
      c.rotation.x += c.userData.rot.x * dt;
      c.rotation.y += c.userData.rot.y * dt;
      c.rotation.z += c.userData.rot.z * dt;
      c.userData.life -= dt;
      if (c.userData.life <= 0 || c.position.y < -1.15) {
        if (c.parent) c.parent.remove(c);
        simCasings.splice(i, 1);
      }
    }

    // Cập nhật chớp lửa đầu nòng
    for (let i = simFlashes.length - 1; i >= 0; i--) {
      const f = simFlashes[i];
      f.userData.life -= dt;
      const t = 1 - Math.max(0, f.userData.life / f.userData.maxLife);
      const s = 1 + t * f.userData.grow;
      f.scale.set(s, s, s);
      if (f.material) f.material.opacity = Math.max(0, 1 - t);
      if (f.userData.life <= 0) {
        if (f.parent) f.parent.remove(f);
        simFlashes.splice(i, 1);
      }
    }
  }

    // ==================== CHẾ ĐỘ THỰC HÀNH TỰ THÁO LẮP (TÍNH GIỜ & ĐẾM LỖI) ====================
    const practice = {
      active: false,
      phase: "disasm", // "disasm" | "asm" | "done"
      stepIdx: 1,
      maxStep: 7,
      wrong: 0,
      elapsed: 0,
      hintTimer: 0,
      wrongNode: null,
      wrongTimer: 0,
      anims: {} // stepNum -> { cur, target }
    };

    function getPracticeMaxStep() {
      const steps = FIELD_STRIP_STEPS[activeWeaponId] || FIELD_STRIP_STEPS.ak47;
      return steps.reduce((m, st, i) => Math.max(m, st.step || (i + 1)), 1);
    }

    function flashObject(objOrId, colorHex, intensity) {
      if (!weaponRoot) return;
      const node = typeof objOrId === "string" ? weaponRoot.getObjectByName(objOrId) : objOrId;
      if (!node) return;
      node.traverse((o) => {
        if (o.isMesh && o.material) {
          o.material.emissive = new THREE.Color(colorHex);
          o.material.emissiveIntensity = intensity;
        }
      });
    }

    function clearAllPracticeHighlights() {
      if (!weaponRoot) return;
      weaponRoot.traverse((o) => {
        if (o.isMesh && o.material) {
          o.material.emissive = new THREE.Color(0x000000);
          o.material.emissiveIntensity = 0;
        }
      });
    }

    function notifyPracticeUi() {
      if (window.AndroidBridge && window.AndroidBridge.onPracticeUpdate) {
        const secs = Math.floor(practice.elapsed);
        const mm = String(Math.floor(secs / 60)).padStart(2, "0");
        const ss = String(secs % 60).padStart(2, "0");
        const label = practice.phase === "done"
          ? "HOÀN THÀNH"
          : ((practice.phase === "disasm" ? "THÁO" : "LẮP") + " · BƯỚC " + practice.stepIdx + "/" + practice.maxStep);
        window.AndroidBridge.onPracticeUpdate(label, practice.wrong, mm + ":" + ss, practice.phase === "done");
      }
    }

    function handlePracticeTap(partId) {
      if (!practice.active || practice.phase === "done") return;
      const steps = FIELD_STRIP_STEPS[activeWeaponId] || FIELD_STRIP_STEPS.ak47;
      const expectedStep = practice.phase === "disasm" ? practice.stepIdx : (practice.maxStep + 1 - practice.stepIdx);
      const validIds = steps
        .filter((st, idx) => (st.step || (idx + 1)) === expectedStep)
        .map((st) => st.id);
      if (validIds.indexOf(partId) >= 0) {
        practice.anims[expectedStep] = practice.anims[expectedStep] || { cur: practice.phase === "disasm" ? 0 : 1, target: 0 };
        practice.anims[expectedStep].target = practice.phase === "disasm" ? 1 : 0;
        clearAllPracticeHighlights();
        practice.hintTimer = 0;
        if (practice.stepIdx < practice.maxStep) {
          practice.stepIdx++;
        } else if (practice.phase === "disasm") {
          practice.phase = "asm";
          practice.stepIdx = 1;
        } else {
          practice.phase = "done";
        }
        notifyPracticeUi();
      } else {
        practice.wrong++;
        practice.wrongNode = partId;
        practice.wrongTimer = 0.55;
        flashObject(partId, 0xef4444, 0.85);
        notifyPracticeUi();
      }
    }

    function startPracticeInternal() {
      stopVisualSection();
      showPins = false;
      practice.active = true;
      practice.phase = "disasm";
      practice.stepIdx = 1;
      practice.maxStep = getPracticeMaxStep();
      practice.wrong = 0;
      practice.elapsed = 0;
      practice.hintTimer = 0;
      practice.anims = {};
      for (let k = 1; k <= practice.maxStep; k++) {
        practice.anims[k] = { cur: 0, target: 0 };
      }
      clearAllPracticeHighlights();
      camera.position.set(-3.05, 1.48, 0.25);
      controls.target.set(-0.22, -0.30, 0);
      controls.update();
      const el = document.getElementById("status-pill");
      if (el) el.style.display = "none";
      notifyPracticeUi();
    }

    function stopPracticeInternal() {
      practice.active = false;
      practice.hintTimer = 0;
      clearAllPracticeHighlights();
      stopVisualSection();
    }

    function hintPracticeInternal() {
      if (!practice.active || practice.phase === "done") return;
      practice.hintTimer = 1.6;
    }

  // API giao tiếp với Kotlin
  window.WeaponEngine = {
    loadWeapon: function (weaponId, glbUrl) {
      let targetUrl = glbUrl;
      if ((!targetUrl || targetUrl.length === 0) && BLENDER_PART_MAP[weaponId]) {
        targetUrl = `https://appassets.androidplatform.net/assets/models/${weaponId}.glb`;
      }
      if (targetUrl && targetUrl.length > 0 && THREE.GLTFLoader) {
        const loader = new THREE.GLTFLoader();
        loader.load(
          targetUrl,
          function (gltf) {
            setupLoadedGltf(gltf.scene, weaponId);
            resetSimForWeapon(weaponId);
          },
          undefined,
          function () {
            loadProceduralWeapon(weaponId);
            resetSimForWeapon(weaponId);
          }
        );
      } else {
        loadProceduralWeapon(weaponId);
        resetSimForWeapon(weaponId);
      }
    },
    setFireMode: function (mode) { setFireModeInternal(mode); },
    rackBolt: function () { rackBoltInternal(); },
    fireShot: function () { fireShotInternal(); },
    reloadMag: function () { reloadMagInternal(); },
    toggleCover: function () { toggleCoverInternal(); },
    playVisualSection: function (secKey) { practice.active = false; playVisualSectionInternal(secKey); },
    stopVisualSection: function () { updateVirtualHand(null, 0, false, 0.016); stopPracticeInternal(); },
    startPractice: function () { startPracticeInternal(); },
    stopPractice: function () { updateVirtualHand(null, 0, false, 0.016); stopPracticeInternal(); },
    hintPractice: function () { hintPracticeInternal(); },
    setShowHand: function (enabled) { handEnabled = Boolean(enabled); if (!handEnabled && virtualHand) virtualHand.visible = false; },
    setExplode: function (percent) {
      explodeFactor = Math.max(0, Math.min(1, Number(percent) / 100));
      partEntries.forEach((entry) => {
        entry.group.position.copy(entry.basePos).addScaledVector(entry.explodeVec, explodeFactor);
      });
    },
    setAutoRotate: function (enabled) {
      controls.autoRotate = Boolean(enabled);
    },
    setWireframe: function (enabled) {
      wireframeEnabled = Boolean(enabled);
      applyHighlight();
    },
    setShowLabels: function (enabled) {
      showPins = Boolean(enabled);
    },
    highlightPart: function (partId) {
      selectPartById(partId, false);
    },
    resetView: function () {
      resetCamera();
    },
    disposeAll: function () {
      clearCurrentWeapon();
      renderer.dispose();
    }
  };
})();
