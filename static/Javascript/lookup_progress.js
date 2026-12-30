function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function appendHashScope(formData) {
    var selected = document.querySelector('input[name="hashScope"]:checked');
    formData.append("hashScope", selected ? selected.value : "common");
    document.querySelectorAll('input[name="hashTypes"]:checked').forEach(function(input) {
        formData.append("hashTypes[]", input.value);
    });
}

function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.content : "";
}

function lookupFetch(url, formData) {
    return fetch(url, {
        method: "POST",
        body: formData,
        credentials: "same-origin",
        headers: {
            "X-CSRF-Token": csrfToken()
        }
    });
}

function lookupErrorMessage(errorCode) {
    if (errorCode === "NoHashTypes") {
        return "Select at least one hash type before running the lookup.";
    }
    if (errorCode === "NoCoveringSites") {
        return "None of the lookup sites currently cover the hash types you selected. Choose common hash types, or include a type that a site can search.";
    }
    if (errorCode === "NoSafePasswordFound") {
        return "StablePass tried 10 passwords with these settings and every one was found or reversed online. The complexity is very low and easily reversible. Increase the length and include uppercase letters, lowercase letters, numbers, and symbols.";
    }
    if (errorCode === "RateLimited") {
        return "Too many lookups were sent from this connection. Wait a minute and try again.";
    }
    if (errorCode === "Busy") {
        return "A lookup is already running from this connection. Wait for it to finish before starting another.";
    }
    if (errorCode === "Forbidden") {
        return "This lookup can only be started from the StablePass page. Reload the page and try again.";
    }
    return "The online hash lookup could not be completed. Please try again in a moment. StablePass will not treat a password as safe unless at least one lookup site responds.";
}

function resetLookupProgress(panelSelector) {
    var panel = document.querySelector(panelSelector);
    if (!panel) {
        return;
    }
    panel.querySelector(".lookup-status-text").textContent = "Preparing lookup...";
    panel.querySelector(".lookup-site-text").textContent = "Waiting to start";
    panel.querySelector(".lookup-progress-bar").style.width = "0%";
    panel.querySelector(".lookup-progress-bar").setAttribute("aria-valuenow", "0");
    var pane = panel.querySelector(".status-pane");
    if (pane) {
        pane.innerHTML = "";
    }
}

function appendStatusLine(panelSelector, level, message) {
    var panel = document.querySelector(panelSelector);
    if (!panel) {
        return;
    }
    var pane = panel.querySelector(".status-pane");
    if (!pane) {
        return;
    }
    var line = document.createElement("div");
    line.className = "status-line status-" + (level || "info");
    line.textContent = message;
    pane.appendChild(line);
    pane.scrollTop = pane.scrollHeight;
}

function updateLookupProgress(panelSelector, eventData) {
    var panel = document.querySelector(panelSelector);
    if (!panel) {
        return;
    }

    var statusText = panel.querySelector(".lookup-status-text");
    var siteText = panel.querySelector(".lookup-site-text");
    var bar = panel.querySelector(".lookup-progress-bar");
    var total = eventData.site_total || 1;
    var index = eventData.site_index || 0;

    if (eventData.event === "log" || eventData.message) {
        appendStatusLine(panelSelector, eventData.level || "info", eventData.message);
    }

    if (eventData.event === "attempt_start") {
        statusText.textContent = "Trying password " + eventData.attempt;
        siteText.textContent = "Candidate: " + eventData.password;
        bar.style.width = "0%";
        bar.setAttribute("aria-valuenow", "0");
        return;
    }

    if (eventData.event === "site_start") {
        var prefix = eventData.attempt ? ("Attempt " + eventData.attempt + " · ") : "";
        statusText.textContent = prefix + "Checking " + eventData.site_index + " of " + eventData.site_total;
        siteText.textContent = eventData.site + " · " + eventData.hash_type;
        var startedPercent = Math.round(((eventData.site_index - 1) / total) * 100);
        bar.style.width = startedPercent + "%";
        bar.setAttribute("aria-valuenow", String(startedPercent));
        return;
    }

    if (eventData.event === "site_result") {
        var resultPrefix = eventData.attempt ? ("Attempt " + eventData.attempt + " · ") : "";
        var outcome = eventData.status === "found" ? "FAIL" : (eventData.status === "skipped" ? "SKIP" : "PASS");
        statusText.textContent = resultPrefix + outcome + " " + eventData.site + " · " + eventData.hash_type;
        siteText.textContent = eventData.detail || "";
        var percent = Math.round((index / total) * 100);
        bar.style.width = percent + "%";
        bar.setAttribute("aria-valuenow", String(percent));
        return;
    }

    if (eventData.event === "attempt_result") {
        if (eventData.result === "pass") {
            statusText.textContent = "Password " + eventData.attempt + " passed the lookups that responded";
            siteText.textContent = eventData.password;
            bar.style.width = "100%";
            bar.setAttribute("aria-valuenow", "100");
        } else if (eventData.outcome === "found") {
            statusText.textContent = "Password " + eventData.attempt + " failed";
            siteText.textContent = "A match was found. Trying another password.";
        }
    }
}

function renderMatchReport(matches, sites) {
    var container = document.getElementById("LookupMatchResults");
    if (!container) {
        return;
    }

    if (!sites || !sites.length) {
        container.innerHTML = "<p>-</p>";
        return;
    }

    var html = [];
    if (matches && matches.length) {
        html.push('<p class="match-summary badpassword">FAIL: matches found on ' + matches.length + " lookup" + (matches.length === 1 ? "" : "s") + ".</p>");
    } else {
        html.push('<p class="match-summary goodpassword">PASS: no matches found on the lookups that responded.</p>');
    }

    html.push('<ul class="lookup-site-list">');
    sites.forEach(function(site) {
        var label = "PASS";
        var css = "site-clear";
        if (site.status === "found") {
            label = "FAIL";
            css = "site-found";
        } else if (site.status === "skipped" || site.status === "error") {
            label = "SKIP";
            css = "site-error";
        }
        html.push(
            '<li class="' + css + '"><strong>' + escapeHtml(label) + " · " +
            escapeHtml(site.site) + " · " + escapeHtml(site.hash_type || "") + ":</strong> " +
            escapeHtml(site.detail || "") +
            "</li>"
        );
    });
    html.push("</ul>");
    container.innerHTML = html.join("");
}

function renderAttemptReport(attempts) {
    var container = document.getElementById("GenerationAttemptResults");
    if (!container) {
        return;
    }
    if (!attempts || !attempts.length) {
        container.innerHTML = "<p>-</p>";
        return;
    }

    var html = ['<p>' + attempts.length + " password" + (attempts.length === 1 ? "" : "s") + " tried.</p>"];
    html.push('<ul class="lookup-site-list">');
    attempts.forEach(function(attempt) {
        var css = attempt.result === "pass" ? "site-clear" : "site-found";
        var detail = attempt.result === "pass" ? "PASS" : "FAIL";
        if (attempt.matches && attempt.matches.length) {
            detail += " — match on " + attempt.matches.map(function(match) {
                return match.site + (match.hash_type ? " (" + match.hash_type + ")" : "");
            }).join(", ");
        }
        html.push(
            '<li class="' + css + '"><strong>#' + attempt.attempt + " " +
            escapeHtml(attempt.result.toUpperCase()) + ":</strong> " +
            escapeHtml(attempt.password) + " — " + escapeHtml(detail) +
            "</li>"
        );
    });
    html.push("</ul>");
    container.innerHTML = html.join("");
}

async function readNdjsonStream(response, onEvent) {
    if (response.status === 403 || response.status === 429) {
        var blocked = {};
        try {
            blocked = await response.json();
        } catch (error) {
            blocked = {};
        }
        onEvent({
            event: "error",
            error: blocked.error || (response.status === 429 ? "RateLimited" : "Forbidden"),
            message: blocked.message || ""
        });
        return;
    }
    if (!response.ok || !response.body) {
        throw new Error("Lookup request failed");
    }

    var reader = response.body.getReader();
    var decoder = new TextDecoder();
    var buffer = "";

    while (true) {
        var chunk = await reader.read();
        if (chunk.done) {
            break;
        }
        buffer += decoder.decode(chunk.value, { stream: true });
        var lines = buffer.split("\n");
        buffer = lines.pop();
        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            if (line) {
                onEvent(JSON.parse(line));
            }
        }
    }

    if (buffer.trim()) {
        onEvent(JSON.parse(buffer.trim()));
    }
}

function fillPasswordReport(data, plaintext) {
    $('#placeholderforgenerator').hide();
    $('#PasswordPlaintextValue').text(plaintext);
    $('#SHA256HashValue').text(data.SHA256Hash);
    $('#MD5HashValue').text(data.MD5Hash);
    $('#SHA1HashValue').text(data.SHA1Hash);
    $('#SHA224HashValue').text(data.SHA224Hash);
    $('#SHA384HashValue').text(data.SHA384Hash);
    $('#SHA512HashValue').text(data.SHA512Hash);
    $('#BLAKE2BHashValue').text(data.BLAKE2BHash);
    $('#BLAKE2SHashValue').text(data.BLAKE2SHash);
    $('#SHA3_224HashValue').text(data.SHA3_224Hash);
    $('#SHA3_256HashValue').text(data.SHA3_256Hash);
    $('#SHA3_384HashValue').text(data.SHA3_384Hash);
    $('#SHA3_512HashValue').text(data.SHA3_512Hash);
    $('#MD4HashValue').text(data.MD4Hash || "-");
    $('#NTLMHashValue').text(data.NTLMHash || "-");
    $('#LowecaseCharacters').text(data.LowercaseCount);
    $('#UppercaseCharacters').text(data.UppercaseCount);
    $('#SymbolCharacters').text(data.SymbolCount);
    $('#NumberCharacters').text(data.NumbersCount);
    $('#PasswordStrengthtextValue').text(data.passwordstrength);

    AdvancedOptionsPasswordStrengthChange();

    passwordcharactersorderlocal = [];
    passwordcharactersorderprint = data.passwordcharactersorder;

    data.passwordcharactersorder.forEach(function(element) {
        passwordcharactersorderlocal.push("<li>" + element + "</li>");
    });

    $("#passwordorderedlist").html(passwordcharactersorderlocal.join(''));
    renderMatchReport(data.matches || [], (data.lookup && data.lookup.sites) || []);
    renderAttemptReport(data.attempts || []);
}

function clearPasswordReport() {
    $("#passwordorderedlist").empty();
    $('#PasswordPlaintextValue').text("-");
    $('#LowecaseCharacters').text("-");
    $('#UppercaseCharacters').text("-");
    $('#SymbolCharacters').text("-");
    $('#NumberCharacters').text("-");
    $('#SHA256HashValue').text("-");
    $('#MD5HashValue').text("-");
    $('#SHA1HashValue').text('-');
    $('#SHA224HashValue').text('-');
    $('#SHA384HashValue').text('-');
    $('#SHA512HashValue').text('-');
    $('#BLAKE2BHashValue').text('-');
    $('#BLAKE2SHashValue').text('-');
    $('#SHA3_224HashValue').text('-');
    $('#SHA3_256HashValue').text('-');
    $('#SHA3_384HashValue').text('-');
    $('#SHA3_512HashValue').text('-');
    $('#MD4HashValue').text('-');
    $('#NTLMHashValue').text('-');
    $('#PasswordStrengthtextValue').text('-');
    renderMatchReport([], []);
    renderAttemptReport([]);
}
