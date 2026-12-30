$(document).ready(function() {
    $("form").on("submit", async function(event) {
        event.preventDefault();

        $("#PasswordStrengthtextValue").removeClass();
        $('#PasswordInput').val("");
        $("#savetxtbutton").addClass("hidden");
        $("#saveprintbutton").addClass("hidden");
        $('#placeholderforgenerator').show();
        clearPasswordReport();

        $("#HolderforAlert").slideDown();
        resetLookupProgress("#HolderforAlert");
        $("#HolderforAlert .fa-cog").addClass("fa-spin");
        $("#SubmitButton").prop("disabled", true);

        var _Passwordpreferences = [];
        $.each($("input[name='preferences']:checked"), function() {
            _Passwordpreferences.push($(this).val());
        });
        var _PasswordLength = $('#slider').val();

        const inputfields = ['#ButtonLowercaseValue', '#ButtonUppercaseValue', '#ButtonSymbolsValue', '#ButtonNumbersValue']
        _passwordcharactersAmount = []

        for (let i = 0; i < inputfields.length; i++) {
            _passwordcharactersAmount.push($(inputfields[i]).val());
        }

        var formData = new FormData();
        _Passwordpreferences.forEach(function(preference) {
            formData.append("Passwordpreferences[]", preference);
        });
        formData.append("PasswordLength", _PasswordLength);
        _passwordcharactersAmount.forEach(function(amount) {
            formData.append("PasswordCharactersAmount[]", amount);
        });
        appendHashScope(formData);

        try {
            var completed = null;
            var failed = null;
            var response = await lookupFetch("/process-stream", formData);

            await readNdjsonStream(response, function(eventData) {
                if (eventData.event === "complete") {
                    completed = eventData;
                    return;
                }
                if (eventData.event === "error") {
                    failed = eventData;
                    return;
                }
                updateLookupProgress("#HolderforAlert", eventData);
            });

            if (failed) {
                $("#HolderforAlert .fa-cog").removeClass("fa-spin");
                if (failed.error === "Nothing Selected") {
                    $("#HolderforAlert").hide();
                    $("#error").modal('show');
                } else if (failed.error === "NoSafePasswordFound") {
                    $("#HolderforAlert .lookup-status-text").text("Stopped after 10 failed passwords");
                    $("#HolderforAlert .lookup-site-text").text("These settings are too easy to reverse");
                    $("#weakPasswordText").text(failed.message || lookupErrorMessage(failed.error));
                    $("#weakPassword").modal('show');
                } else {
                    $("#lookupErrorText").text(failed.message || lookupErrorMessage(failed.error));
                    $("#lookupError").modal('show');
                }
                return;
            }

            if (!completed) {
                $("#HolderforAlert").hide();
                $("#lookupError").modal('show');
                return;
            }

            $("#savetxtbutton").removeClass("hidden");
            $("#saveprintbutton").removeClass("hidden");

            Global_password = completed.password
            Global_passwordstrength = completed.passwordstrength

            PrintArray = [
                ["SHA256 Hash: ", completed.SHA256Hash],
                ["MD5 Hash: ", completed.MD5Hash],
                ["SHA1 Hash: ", completed.SHA1Hash],
                ["SHA224 Hash: ", completed.SHA224Hash],
                ["SHA384 Hash: ", completed.SHA384Hash],
                ["SHA512 Hash: ", completed.SHA512Hash],
                ["BLAKE2S Hash: ", completed.BLAKE2SHash],
                ["BLAKE2B Hash: ", completed.BLAKE2BHash],
                ["SHA3_224 Hash: ", completed.SHA3_224Hash],
                ["SHA3_256 Hash: ", completed.SHA3_256Hash],
                ["SHA3_384 Hash: ", completed.SHA3_384Hash],
                ["SHA3_512 Hash: ", completed.SHA3_512Hash],
                ["Lowercase Characters: ", completed.LowercaseCount],
                ["Uppercase Characters: ", completed.UppercaseCount],
                ["Symbol Characters: ", completed.SymbolCount],
                ["Number Characters: ", completed.NumbersCount]
            ]

            $('#PasswordInput').val(completed.password);
            fillPasswordReport(completed, completed.password);
            $("#HolderforAlert .fa-cog").removeClass("fa-spin");
            $("#HolderforAlert .lookup-status-text").text("Finished after " + completed.attempts.length + " attempt" + (completed.attempts.length === 1 ? "" : "s"));
            $("#HolderforAlert .lookup-site-text").text("Accepted password: " + completed.password);
            $("#HolderforAlert .lookup-progress-bar").css("width", "100%");
        } catch (error) {
            $("#HolderforAlert").hide();
            $("#lookupError").modal('show');
        } finally {
            $("#SubmitButton").prop("disabled", false);
        }
    });
});
