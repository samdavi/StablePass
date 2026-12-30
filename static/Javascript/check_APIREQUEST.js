$(document).ready(function() {
    $("form").on("submit", async function(event) {
        event.preventDefault();

        $("#PasswordStrengthtextValue").removeClass();
        $('#PasswordCheckerStatus').removeClass();
        $('#PasswordCheckerStatus').text('');
        $('#placeholderforgenerator').show();
        clearPasswordReport();
        $("#MatchLocationSummary").addClass("hidden").empty();

        GeneratePasswordPrompt = document.getElementById("CheckPasswords");

        GeneratePasswordPrompt.classList.add("hidden");
        $("#HolderforAlert_checking").slideDown();
        resetLookupProgress("#HolderforAlert_checking");
        $("#CheckerSubmitButton").prop("disabled", true);

        var _password = document.getElementById('PasswordInput_checking').value;
        var formData = new FormData();
        formData.append("passwordcheckerinput", _password);
        appendHashScope(formData);

        try {
            var completed = null;
            var failed = null;
            var response = await lookupFetch("/processchecker-stream", formData);

            await readNdjsonStream(response, function(eventData) {
                if (eventData.event === "complete") {
                    completed = eventData;
                    return;
                }
                if (eventData.event === "error") {
                    failed = eventData;
                    return;
                }
                updateLookupProgress("#HolderforAlert_checking", eventData);
            });

            if (failed) {
                if (failed.error === "NoPasswordEntered") {
                    $("#HolderforAlert_checking").hide();
                    $("#modalCenter").modal('show');
                } else {
                    $("#lookupErrorText").text(failed.message || lookupErrorMessage(failed.error));
                    $("#lookupError").modal('show');
                }
                return;
            }

            if (!completed) {
                $("#HolderforAlert_checking").hide();
                $("#lookupError").modal('show');
                return;
            }

            $("#HolderforAlert_checking .fa-cog").removeClass("fa-spin");
            $("#HolderforAlert_checking .lookup-status-text").text(completed.passwordstatus === "Cracked" ? "Check finished: FAIL" : "Check finished: PASS");
            $("#HolderforAlert_checking .lookup-progress-bar").css("width", "100%");
            fillPasswordReport(completed, _password);

            if (completed.passwordstatus == "Cracked") {
                $("#PasswordCheckerStatus").addClass("badpassword");
                $("#PasswordCheckerStatus").text("The hash of ' " + _password + " ' was found online and is not safe to use.");
                GeneratePasswordPrompt.classList.remove("hidden");
            } else {
                $("#PasswordCheckerStatus").addClass("goodpassword");
                $("#PasswordCheckerStatus").text("The hash of ' " + _password + " ' was not found online and is safe to use.");
            }

            if (completed.matches && completed.matches.length) {
                var matchHtml = "<strong>Match found on:</strong><ul>";
                completed.matches.forEach(function(match) {
                    matchHtml += "<li>" + escapeHtml(match.site) +
                        (match.detail ? " — " + escapeHtml(match.detail) : "") +
                        "</li>";
                });
                matchHtml += "</ul>";
                $("#MatchLocationSummary").html(matchHtml).removeClass("hidden");
            } else {
                $("#MatchLocationSummary")
                    .html("<strong>PASS:</strong> no matches found on the lookups that responded. Skipped sites are listed in the status pane and report.")
                    .removeClass("hidden");
            }
        } catch (error) {
            $("#HolderforAlert_checking").hide();
            $("#lookupError").modal('show');
        } finally {
            $("#CheckerSubmitButton").prop("disabled", false);
        }
    });
});
