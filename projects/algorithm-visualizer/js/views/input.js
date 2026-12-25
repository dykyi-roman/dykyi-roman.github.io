/* ===== Input: the fields above the picture that replace the input of the algorithm ===== */

(function() {
    'use strict';

    /* fields: [{ name, key, text, type: 'number' | 'text' | 'select', min, max, options(data) }],
               name is the property of the data that the field shows
       read(values, data): the new input made of what is typed, or null if it makes no sense
       A number and a list are taken as soon as they change, texts wait for Enter or the button. */
    AV.parts.input = function(fields, read) {
        return function(host, data, mode) {
            var typed = fields.some(function(field) { return field.type === 'text'; });
            var form = AV.el('form', { 'class': 'av-input', autocomplete: 'off', novalidate: '' });

            var inputs = fields.map(function(field) {
                var input = field.type === 'select'
                    ? AV.el('select', { name: field.name }, field.options(data).map(function(option) {
                        return AV.el('option', { value: option }, String(option));
                    }))
                    : AV.el('input', {
                        name: field.name, type: field.type, min: field.min, max: field.max,
                        maxlength: field.type === 'text' ? field.max : null,
                        size: field.type === 'text' ? Math.min(field.max, 34) : null, spellcheck: 'false'
                    });
                input.value = data[field.name];
                form.append(AV.el('label', null, [AV.tr(field.key, null, field.text), input]));
                return input;
            });
            if (typed) form.append(AV.el('button', { type: 'submit' }, AV.tr('av.input.apply', null, 'Apply')));

            function valueOf(field, input) {
                /* A char out of the basic plane, an emoji for example, is two units of a string: there is no cell for it */
                if (field.type === 'text') return input.value.replace(/[\uD800-\uDFFF]/g, '');
                if (field.type === 'select') return input.value;
                var number = Math.round(input.valueAsNumber);
                return isNaN(number) ? data[field.name] : Math.min(field.max, Math.max(field.min, number));
            }

            function take() {
                var values = {};
                fields.forEach(function(field, i) { values[field.name] = valueOf(field, inputs[i]); });
                var next = read(values, data);
                form.classList.toggle('is-wrong', !next);
                if (!next) return;

                /* load() draws everything anew: the field that was edited keeps the focus */
                var active = inputs.indexOf(document.activeElement);
                AV.player.load(mode, next);
                if (active !== -1) document.querySelectorAll('.av-input label > *')[active].focus();
            }

            form.addEventListener('submit', function(event) {
                event.preventDefault();
                take();
            });
            if (!typed) form.addEventListener('change', take);
            host.append(form);
        };
    };
})();
