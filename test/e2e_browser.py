import os
import subprocess
import sys
import time
import base64
import hashlib
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent

# Start local E2E server
proc = subprocess.Popen(
    ["node", str(ROOT / "scripts" / "e2e_server.mjs")],
    stdout=subprocess.PIPE,
    stderr=subprocess.PIPE,
    text=True,
    cwd=str(ROOT),
)

try:
    url = None
    deadline = time.time() + 10
    while time.time() < deadline:
        line = proc.stdout.readline().strip()
        if line.startswith("E2E_URL="):
            url = line.split("=", 1)[1]
            break
    if not url:
        raise RuntimeError(f"Server failed to start: {proc.stderr.read()}")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, executable_path=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE"), args=["--no-sandbox"])
        context = browser.new_context(viewport={"width": 1280, "height": 900})
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
        expected_lab_429 = []
        def collect_console(msg):
            if msg.type != "error":
                return
            if (expected_lab_429 and "/api/ai/lab" in msg.location.get("url", "")
                and "429" in msg.text and msg.text.startswith("Failed to load resource:")):
                expected_lab_429.pop()
                return
            errors.append(f"CONSOLE_ERROR: {msg.text}")
        page.on("console", collect_console)

        page.goto(url, wait_until="networkidle")
        page.wait_for_selector("#startup", state="hidden", timeout=10000)

        # 1. Verify 41 references in Template Vault
        page.click('button[data-page="library"]')
        page.wait_for_selector("#grid .ref-card", timeout=5000)
        card_count = page.locator("#grid .ref-card").count()
        assert card_count == 41, f"Expected 41 references, got {card_count}"
        page.locator("#grid .ref-card").first.get_by_role("button", name="Fiche", exact=True).click()
        page.get_by_text("Modifier la référence en direct", exact=True).click()
        page.locator("#detail").get_by_label("Nom", exact=True).fill("Aperçu référence locale")
        assert "Aperçu référence locale" in page.locator("#dialogTitle").inner_text()
        page.locator("#detail").get_by_role("button", name="Annuler les modifications").click()
        assert "Aperçu référence locale" not in page.locator("#dialogTitle").inner_text()
        page.locator("#detail").press("Escape")
        page.locator("#detail").wait_for(state="hidden",timeout=5000)

        # 2. Verify all V10 navigation pages open without errors
        for pg in ["overview", "reverse", "dna", "knowledge", "quality-page", "brands", "campaigns", "projects", "settings", "guide", "studio"]:
            page.click(f'button[data-page="{pg}"]')
            assert not page.locator(f"section#{pg}").is_hidden(), f"Page {pg} should be visible"

        # 3. Verify Reverse Design SVG generation
        page.click('button[data-page="reverse"]')
        page.click("#v10ReverseGenerate")
        page.wait_for_selector("#v10ReverseSvg svg", timeout=5000)
        assert page.locator("#v10ReverseLayers .v10-layer-item").count() >= 5
        first_layer = page.locator("#v10ReverseLayers .v10-layer-item").first
        first_layer.get_by_text("Éditer le calque en direct", exact=True).click()
        first_layer.get_by_label("Nom du calque").fill("Fond ajusté E2E")
        assert "Fond ajusté E2E" in page.locator("#v10ReverseSvg").inner_text()
        first_layer.get_by_role("button", name="Valider dans le plan").click()
        with page.expect_download() as edited_plan:
            page.click("#v10ReverseExportJson")
        assert json.loads(edited_plan.value.path().read_text())["layers"][0]["name"] == "Fond ajusté E2E"


        # 4. Verify Visual DNA extraction & mixing
        page.click('button[data-page="dna"]')
        page.click("#v10DnaExtract")
        page.wait_for_selector("#v10DnaList .v10-card")
        page.click("#v10DnaExtract")
        page.locator("#v10DnaList .v10-card").nth(1).wait_for()
        page.click("#v10DnaMix")
        assert "Composition inspirée" in page.locator("#v10DnaMixResult").inner_text()
        dna = page.locator("#v10DnaList .v10-card").first
        dna.get_by_text("Modifier l’ADN en direct", exact=True).click()
        dna.get_by_label("Identité visuelle").fill("ADN E2E")
        dna.get_by_label("Palette HEX").fill("#112233, #445566")
        assert "ADN E2E" in dna.locator("h3").inner_text()
        assert dna.locator(".dna-swatches span").count() == 2
        dna.get_by_role("button", name="Enregistrer les modifications").click()
        dna.get_by_text("Modifications enregistrées.", exact=True).wait_for()
        saved_dnas = page.request.get(f"{url}/api/v10/visual_dna").json()
        assert any(d["styleIdentity"]=="ADN E2E" and d["colorSignature"]["palette"]==["#112233","#445566"] for d in saved_dnas)


        # 5. Verify Knowledge Base search + CRUD
        page.click('button[data-page="knowledge"]')
        page.locator("#knowledge details summary").click()
        page.fill("#v10KbTitle", "Règle E2E")
        page.fill("#v10KbDef", "Définition E2E vérifiée")
        page.click("#v10KbAdd")
        page.locator("#v10KbList").get_by_text("Règle E2E", exact=False).wait_for(timeout=6000)
        page.fill("#v10KbSearch", "détourage")
        assert page.locator("#v10KbList .v10-card").count() >= 1

        # 6. Verify Quality Control & Brand/Campaign Studio CRUD
        page.click('button[data-page="quality-page"]')
        page.click("#v10QcRun")
        assert "Score heuristique" in page.locator("#v10QcOutput").inner_text()

        page.click('button[data-page="brands"]')
        page.fill("#v10BrandName", "Marque E2E")
        page.fill("#v10BrandPalette", "#111111, #FFFFFF")
        page.click("#v10BrandAdd")
        assert "Marque E2E" in page.locator("#v10BrandList").inner_text()
        brand = page.locator("#v10BrandList .v10-card").filter(has_text="Marque E2E")
        brand.get_by_text("Modifier la marque en direct", exact=True).click()
        brand.get_by_label("Nom de la marque").fill("Marque en direct")
        assert page.locator("#v10BrandList").get_by_role("heading", name="Marque en direct", exact=True).is_visible()
        editor = page.locator("#v10BrandList .v10-card").filter(has_text="Marque en direct")
        editor.get_by_role("button", name="Enregistrer les modifications", exact=True).click()
        page.locator("#v10BrandList details[open]").wait_for(state="hidden",timeout=5000)
        page.locator("#v10BrandList").get_by_role("heading", name="Marque en direct", exact=True).wait_for(timeout=5000)

        page.click('button[data-page="campaigns"]')
        page.fill("#v10CampaignTitle", "E2E Campagne")
        page.check("#v10Campaign5Dev")
        page.click("#v10CampaignGenerate")
        assert "#fyp" in page.locator("#v10CampaignOutput").inner_text()
        card = page.locator("#v10CampaignList .v10-card").first
        card.get_by_text("Modifier la campagne en direct", exact=True).click()
        card.get_by_label("Format de campagne", exact=True).select_option("1:1")
        assert "1080×1080" in card.inner_text()
        card.get_by_role("button", name="Annuler les modifications", exact=True).click()
        assert "1080×1080" not in card.inner_text()
        assert "E2E Campagne" in page.locator("#v10CampaignList").inner_text()

        # 7. Verify Temporary Image Lab: upload PNG -> adaptive fast analysis -> report saved -> temp image released -> reload -> report still present!
        page.click('button[data-page="studio"]')
        page.get_by_text("Laboratoire d’analyse visuelle", exact=True).click()
        # Generate a 200x260 PNG in-browser via canvas and feed to #labImage
        page.evaluate("""() => {
            const c = document.createElement('canvas');
            c.width = 200; c.height = 260;
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#161A21'; ctx.fillRect(0, 0, 200, 260);
            ctx.fillStyle = '#FF7900'; ctx.fillRect(20, 20, 160, 60);
            c.toBlob((blob) => {
                const f = new File([blob], 'poster-e2e.png', { type: 'image/png' });
                const dt = new DataTransfer();
                dt.items.add(f);
                const inp = document.getElementById('labImage');
                inp.files = dt.files;
                inp.dispatchEvent(new Event('change', { bubbles: true }));
            }, 'image/png');
        }""")
        page.wait_for_selector("#labPreview:not([hidden])", timeout=5000)
        page.select_option("#labMode", "fast")
        lab_attempts = []
        def temporarily_limit_lab(route):
            lab_attempts.append(route.request.post_data_json["zone"])
            if len(lab_attempts) == 1:
                expected_lab_429.append(True)
                route.fulfill(status=429, headers={"Retry-After": "1"}, json={
                    "error": "Limite temporaire de requêtes IA", "code": "APP_AI_RATE_LIMIT", "retryAfterSeconds": 1,
                })
            else:
                route.continue_()
        page.route("**/api/ai/lab", temporarily_limit_lab)
        page.click("#labAnalyze")
        page.get_by_text("Pause IA · reprise", exact=False).wait_for(timeout=5000)
        page.wait_for_selector("#labSavedReports .v10-layer-item", timeout=10000)
        assert lab_attempts == ["global", "global"], lab_attempts
        page.unroute("**/api/ai/lab", temporarily_limit_lab)
        # Verify temporary image was auto-released after report save while report remains visible!
        page.wait_for_selector("#labPreview", state="hidden", timeout=5000)
        assert page.locator("#labResults details").count() >= 1, "Report should remain visible after image release"

        # Reload page and verify saved report is still accessible without source image
        page.reload(wait_until="networkidle")
        page.wait_for_selector("#startup", state="hidden", timeout=10000)
        page.get_by_text("Laboratoire d’analyse visuelle", exact=True).click()
        page.wait_for_selector("#labSavedReports .v10-layer-item", timeout=5000)
        assert page.locator("#labSavedReports .v10-layer-item").count() >= 1, "Saved report should persist across reload"

        # 8. Verify Dark/Light mode toggle
        page.click('button[data-page="settings"]')
        page.select_option("#v10ThemeSelect", "dark")
        assert page.evaluate("document.documentElement.getAttribute('data-theme')") == "dark"

        # 9. Verify AI Autofill from message -> fills Studio fields & command + Undo restores
        page.click('button[data-page="studio"]')
        page.fill("#chatInput", "Créer une affiche concert Night of Praise au Palais du Peuple en 4:5")
        page.click("#chatAutofill")
        page.wait_for_selector("#chatAutofillUndo:not([hidden])", timeout=5000)
        assert page.input_value("#projectName") == "Concert E2E Autofill"
        assert page.input_value("#command") == "concertflyer"
        assert "Night of Praise" in page.locator("#output").inner_text()
        page.click("#chatAutofillUndo")
        assert page.input_value("#projectName") == ""

        # V11: one canonical output, geometry preview, persistence, legacy compatibility
        page.click("#quickGreeting")
        page.wait_for_function("document.querySelector('#output').textContent.includes('--engine design-ir-1.0.0')")
        assert page.locator("#output").inner_text().count("--format ") == 1
        assert "Bon week-end" in page.locator("#output").inner_text()
        assert page.locator("#designIRInspector svg").count() == 1
        page.get_by_role("button", name="Éditer la maquette en direct").click()
        target = page.locator('#designIRInspector g[aria-label="Sélectionner subject"]')
        target.focus()
        before = page.locator("#output").inner_text()
        target.press("Shift+ArrowRight")
        shifted = page.locator("#output").inner_text()
        assert shifted != before and "Bon week-end" in shifted
        page.get_by_role("button", name="Annuler", exact=True).click()
        assert page.locator("#output").inner_text() == before
        page.get_by_role("button", name="Rétablir", exact=True).click()
        assert page.locator("#output").inner_text() == shifted
        target.scroll_into_view_if_needed()
        bounds = target.bounding_box()
        assert bounds is not None
        sx, sy = bounds["x"] + bounds["width"]*.45, bounds["y"] + bounds["height"]*.24
        page.mouse.move(sx,sy)
        page.mouse.down()
        page.mouse.move(sx+10,sy+1,steps=5)
        page.mouse.up()
        assert page.locator("#output").inner_text() != shifted, page.locator("#designIRInspector").inner_text()
        page.get_by_role("button", name="Annuler", exact=True).click()
        assert page.locator("#output").inner_text() == shifted
        page.get_by_label("Occasion / titre", exact=True).fill("Bon dimanche")
        after = page.locator("#output").inner_text()
        assert "Bon dimanche" in after
        assert next(l for l in shifted.splitlines() if l.startswith("subject :")) == next(l for l in after.splitlines() if l.startswith("subject :"))
        page.get_by_label("Occasion / titre", exact=True).fill("Bon week-end")
        command_before_save = page.locator("#output").inner_text()
        page.click("#save")
        page.get_by_text("Projet enregistré.", exact=True).wait_for(timeout=5000)
        page.click('button[data-page="projects"]')
        project = page.locator("#projectList .project").first
        project.get_by_text("Renommer le projet en direct").click()
        project.get_by_label("Nom du projet").fill("Projet renommé en direct")
        assert project.locator("h3").inner_text() == "Projet renommé en direct"
        project.get_by_role("button", name="Enregistrer les modifications").click()
        project.get_by_text("Modifications enregistrées.", exact=True).wait_for()
        project.get_by_role("button", name="Ouvrir", exact=True).click()
        assert page.input_value("#projectName") == "Projet renommé en direct"
        assert page.locator("#output").inner_text() == command_before_save
        page.select_option("#commandEngine", "legacy")
        assert "BRIEF CRÉATIF · 5DESIGN V5.1" in page.locator("#output").inner_text()
        page.select_option("#commandEngine", "v11")

        # A saved Lab report converts without reuploading the reference.
        page.locator("#labSavedReports .v10-layer-item").first.get_by_role("button", name="Ouvrir").click()
        assert page.locator("#labApplyDesignIR").is_enabled()
        assert page.locator("#labApplyDesignIR").inner_text() == "Adapter au projet"
        page.locator("#labApplyDesignIR").click()
        page.get_by_text("2 élément(s) DesignIR intégrés.", exact=False).wait_for(timeout=5000)
        assert "visual-subject-mask" not in page.locator("#output").inner_text()  # export is human-readable
        assert "hair-edge" in page.locator("#output").inner_text()
        assert page.locator("#output").inner_text().count("--format ") == 1
        assert "Bon week-end" in page.locator("#output").inner_text()
        assert page.locator("#labPreview").is_hidden()
        assert page.input_value("#irExport") == "brief"
        assert page.get_by_role("button", name="Retirer la référence du brief").is_visible()
        page.locator("#projectName").evaluate("(e) => { e.value = 'Brief avec référence'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        assert "reference" in page.locator("#output").inner_text()
        assert "hair-edge" in page.locator("#output").inner_text()

        page.locator("#renderQualityPanel summary").click()
        page.set_input_files("#renderQualityImage", ROOT / "test" / "fixtures" / "design-ir-live.jpg")
        page.click("#renderQualityRun")
        page.get_by_text("Teste le contraste de l’affiche.", exact=True).wait_for(timeout=5000)
        assert "420 × 630 px" in page.locator("#renderQualityResult").inner_text()
        assert "1920 px" in page.locator("#renderQualityResult").inner_text()

        # Expert typography applies line breaks without changing exact title characters.
        page.locator("#designIRPanel").evaluate("(p) => { if (!p.open) p.open = true }")
        page.get_by_role("button", name="Mode expert", exact=True).click()
        page.locator("#designIRInspector").get_by_role("button", name="350 · main-typography", exact=True).click()
        page.get_by_label("Disposition des lignes").fill("Bon \nweek-end")
        page.get_by_role("button", name="Appliquer les retours", exact=True).click()
        assert 'Retours de composition obligatoires' in page.locator("#output").inner_text()
        assert '"Bon week-end"' in page.locator("#output").inner_text()

        # A reviewed plan may repair an existing report without reuploading or changing exact text.
        page.get_by_text("Corriger les observations du Lab", exact=True).click()
        page.get_by_label("Plan de référence vérifié (JSON)").fill('{"version":1,"elements":[{"id":"heading","role":"headline","box":{"x":0.1,"y":0.07,"width":0.78,"height":0.18},"order":25,"confidence":"high","lines":["Bon","week-end"]}],"occlusions":[]}')
        page.get_by_role("button", name="Appliquer le plan vérifié").click()
        page.get_by_text("Plan vérifié appliqué au brouillon", exact=False).wait_for(timeout=5000)
        assert "Bon week-end" in page.locator("#output").inner_text()

        # Exact original Lab → Brief: preserve the original bytes and native canvas.
        original = Path(os.environ.get("PLAYWRIGHT_ORIGINAL_FLYER", ROOT / "test" / "fixtures" / "design-ir-live.jpg"))
        original_bytes = original.read_bytes()
        original_hash = hashlib.sha256(original_bytes).hexdigest()
        page.check("#labHoldOriginal")
        page.set_input_files("#labImage", original)
        page.select_option("#labMode", "detailed")
        page.click("#labAnalyze")
        page.get_by_text("original en mémoire, prêt à transférer", exact=False).wait_for(timeout=10000)
        native = page.locator("#labPreview").evaluate("(img) => [img.naturalWidth, img.naturalHeight]")
        page.get_by_role("button", name="Envoyer l’original au brief").click()
        page.locator("#originalBrief").wait_for(timeout=5000)
        assert page.locator("#labPreview").is_hidden()
        assert page.locator("#originalPreview").evaluate("(img) => img.decode().then(() => [img.naturalWidth,img.naturalHeight])") == native
        assert f"{native[0]} × {native[1]} px" in page.locator("#originalCaption").inner_text()
        assert "fichier vérifié par empreinte" in page.locator("#originalCaption").inner_text()
        overlay = page.locator("#rasterOverlayEditor")
        overlay.get_by_text("Retoucher une copie en direct", exact=True).click()
        overlay.get_by_role("button", name="Ajouter un rectangle").click()
        overlay.get_by_label("Position X (%)", exact=True).fill("15")
        overlay.get_by_label("Position X (%)", exact=True).press("Tab")
        overlay.get_by_role("button", name="Ajouter du texte").click()
        overlay.get_by_label("Texte ajouté").fill("Retouche E2E")
        overlay.get_by_label("Texte ajouté").press("Tab")
        overlay.get_by_role("button", name="Annuler", exact=True).click()
        assert overlay.get_by_label("Texte ajouté").input_value() == ""
        overlay.get_by_role("button", name="Rétablir", exact=True).click()
        assert overlay.get_by_label("Texte ajouté").input_value() == "Retouche E2E"
        with page.expect_download() as overlay_download:
            overlay.get_by_role("button", name="Exporter la copie retouchée (PNG)").click()
        overlay_bytes = overlay_download.value.path().read_bytes()
        assert overlay_bytes[:8] == b"\x89PNG\r\n\x1a\n"
        assert [int.from_bytes(overlay_bytes[n:n+4], 'big') for n in (16,20)] == native

        with page.expect_download() as native_download:
            page.get_by_role("button", name="Télécharger l’original", exact=True).click()
        assert native_download.value.path().read_bytes() == original_bytes
        with page.expect_download() as design_download:
            page.get_by_role("button", name="Exporter le JSON DesignIR", exact=True).click()
        original_ir = json.loads(design_download.value.path().read_text())
        assert original_ir["canvas"]["width"] == native[0] and original_ir["canvas"]["height"] == native[1]
        assert original_ir["sourceArtwork"]["sha256"] == original_hash
        assert original_ir["spatialElements"][0]["boundingBox"] == {"x":0,"y":0,"width":1,"height":1}
        assert len(original_ir["layerGraph"]) == 1
        with page.expect_download() as report_download:
            page.get_by_role("button", name="Exporter le rapport lié").click()
        report_body = report_download.value.path().read_text()
        assert "data:image/" not in report_body
        assert json.loads(report_body)["measured"]["sourceSha256"] == original_hash
        page.get_by_role("button", name="Fermer et libérer l’image").click()
        assert page.locator("#originalBrief").is_hidden()
        assert page.locator("#originalPreview").get_attribute("src") is None
        # Reattach the same asset without a second provider call.
        with page.expect_file_chooser() as reattach:
            page.get_by_role("button", name="Envoyer l’original au brief").click()
        reattach.value.set_files(original)
        page.locator("#originalBrief").wait_for(timeout=5000)
        page.get_by_role("button", name="Fermer et libérer l’image").click()

        # Source-first path: switch references in one session without inheriting anything.
        extra = Path(os.environ.get("PLAYWRIGHT_SECOND_FLYER", ROOT / "test" / "fixtures" / "design-ir-live.jpg"))
        scenarios = [(original, "Manette de jeu", "EXQ"), (extra, "Minibus à droite", "Manette")]
        for i, (file, _, _) in enumerate(scenarios):
            data = base64.b64encode(file.read_bytes()).decode()
            w, h = page.evaluate("""data => new Promise((ok,fail) => {
                const im = new Image(); im.onload=()=>ok([im.naturalWidth,im.naturalHeight]);
                im.onerror=fail; im.src='data:image/jpeg;base64,'+data;
            })""", data)
            report = {"id":f"source_test_{i}", "title":f"Source test {i}", "measured":{"width":w,"height":h,"paletteSample":[],"sourceSha256":hashlib.sha256(file.read_bytes()).hexdigest()}, "regions":[{"zone":"global","sections":{"inventory":scenarios[i][1],"uncertainty":"Petits caractères à relire."}}], "errors":[]}
            saved = page.request.put(f"{url}/api/v10/visual_reports/source_test_{i}", data=report, headers={"Origin":url})
            assert saved.ok, saved.text()
        page.reload(wait_until="networkidle")
        page.get_by_text("Laboratoire d’analyse visuelle", exact=True).click()
        report = page.locator("#labSavedReports .v10-layer-item").filter(has_text="Source test 0")
        report.get_by_text("Renommer le rapport en direct", exact=True).click()
        report.get_by_label("Nom du rapport").fill("Source test 0 · Nom affiché")
        assert "Nom affiché" in report.locator("strong").inner_text()
        report.get_by_role("button", name="Enregistrer les modifications").click()
        report.get_by_text("Modifications enregistrées.", exact=True).wait_for()
        source_document = next(x for x in page.request.get(f"{url}/api/v10/visual_reports").json() if x["id"] == "source_test_0")
        assert source_document["title"]=="Source test 0" and source_document["displayTitle"].endswith("Nom affiché")
        report.get_by_role("button", name="Ouvrir", exact=True).click()
        page.get_by_role("button", name="Ouvrir ce rapport en rétro-conception", exact=True).click()
        assert page.locator("#v10ReverseLayers .v10-layer-item").count() == 0
        page.click('button[data-page="studio"]')
        page.get_by_role("button", name="Préparer l’ADN depuis ce rapport").click()
        page.click("#v10DnaExtract")
        page.locator("#v10DnaList h3").filter(has_text="Source test 0").wait_for()
        profiles = page.request.get(f"{url}/api/v10/visual_dna").json()
        report_profile = next(d for d in profiles if d.get("sourceId") == "source_test_0")
        assert report_profile["colorSignature"]["palette"] == []
        assert report_profile["typography"] == "Non déterminé dans le rapport"
        page.click('button[data-page="studio"]')
        for i, (file, required, forbidden) in enumerate(scenarios):
            page.locator("#labSavedReports .v10-layer-item").filter(has_text=f"Source test {i}").get_by_role("button",name="Ouvrir",exact=True).click()
            page.get_by_role("button", name="Envoyer l’analyse au brief", exact=True).click()
            assert required in page.locator("#originalBriefText").inner_text()
            assert forbidden not in page.locator("#originalBriefText").inner_text()
            assert page.locator("#originalPreview").is_hidden()
            with page.expect_download() as report_brief:
                page.get_by_role("button", name="Exporter le JSON du brief", exact=True).click()
            structured = json.loads(report_brief.value.path().read_text())
            assert structured["source"]["reportId"] == f"source_test_{i}"
            assert structured["zones"][0]["sections"]["inventory"] == required
            if i == 0:
                page.get_by_text("Relire et corriger le brief", exact=True).click()
                page.get_by_label("Texte du brief", exact=True).fill("Manette réellement visible sur le flyer.")
                assert "Manette réellement visible sur le flyer." in page.locator("#originalBriefText").inner_text()
                page.get_by_role("button", name="Appliquer cette correction", exact=True).click()
                assert "Manette réellement visible sur le flyer." in page.locator("#originalBriefText").inner_text()
                with page.expect_download() as reviewed_export:
                    page.get_by_role("button", name="Exporter le JSON du brief", exact=True).click()
                reviewed = json.loads(reviewed_export.value.path().read_text())
                assert reviewed["zones"][0]["sections"]["inventory"] == "Manette réellement visible sur le flyer."
                assert reviewed["review"]["corrections"][0]["source"] == "user-reviewed"
                with page.expect_download() as unchanged_report:
                    page.get_by_role("button", name="Exporter le rapport lié", exact=True).click()
                assert json.loads(unchanged_report.value.path().read_text())["regions"][0]["sections"]["inventory"] == required
                page.get_by_role("button", name="Rétablir cette rubrique", exact=True).click()
                assert "Manette réellement visible" not in page.locator("#originalBriefText").inner_text()
            if i == 1:
                rendered_file = Path(os.environ.get("PLAYWRIGHT_COMPARISON_RENDER", ROOT / "test" / "fixtures" / "design-ir-live.jpg"))
                page.get_by_text("Vérifier les textes et le rendu", exact=True).click()
                page.set_input_files("#flyerEvidenceSource", file)
                page.get_by_role("button", name="Vérifier les petits textes", exact=True).click()
                page.locator("#flyerEvidenceResult").get_by_text("14 FÉVRIER", exact=True).wait_for(timeout=8000)
                evidence_text = page.locator("#flyerEvidenceResult").inner_text()
                assert "non concordant" in evidence_text and not "Tél. 00 123" in evidence_text
                assert "14 FÉVRIER" not in page.locator("#originalBriefText").inner_text()
                page.set_input_files("#flyerEvidenceRender", rendered_file)
                page.get_by_role("button", name="Comparer le rendu à l’original et au brief", exact=True).click()
                page.locator("#flyerEvidenceResult").get_by_text("Le minibus de l’original manque dans le rendu.", exact=False).wait_for(timeout=8000)
                assert "Cadrage mesuré" in page.locator("#flyerEvidenceResult").inner_text()
            page.get_by_role("button", name="Fermer et libérer l’image").click()
            with page.expect_file_chooser() as attach:
                page.get_by_role("button", name="Vérifier sur l’image originale", exact=True).click()
            attach.value.set_files(file)
            page.get_by_role("heading", name="Brief de reconstruction · image source").wait_for(timeout=10000)
            brief = page.locator("#originalBriefText").inner_text()
            assert required in brief and forbidden not in brief and '"Bon week-end"' not in brief
            assert file.name in brief
            page.get_by_role("button", name="Fermer et libérer l’image").click()

        # 10. Studio and private library must stay within narrow viewports.
        for width in (390, 360):
            page.set_viewport_size({"width": width, "height": 844})
            for mobile_page in ("studio", "library"):
                page.click(f'button[data-page="{mobile_page}"]')
                assert not page.locator(f"section#{mobile_page}").is_hidden()
                dimensions = page.evaluate("({ actual: document.documentElement.scrollWidth, viewport: window.innerWidth })")
                assert dimensions["actual"] <= dimensions["viewport"] + 2, f"{mobile_page} overflow at {width}px: {dimensions}"
            assert page.locator('#library a[href="/pinterest"]').is_visible()
            assert page.locator('.header-actions a[href="/pinterest"]').count() == 0

        assert not errors, f"Browser errors detected: {errors}"
        print("E2E_BROWSER_PASS: All 10 desktop + mobile end-to-end browser scenarios passed with 0 errors!")
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=5)
