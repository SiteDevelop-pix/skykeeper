window.PVO = window.PVO || {};

(function (PVO) {
  'use strict';

  const badgeDefinitions = Object.freeze({
    new: {
      className: 'menu-new-badge',
      label: 'NEW!'
    },
    exclusiveVehicle: {
      className: 'garage-exclusive-badge',
      labelKey: 'vehicleExclusive',
      iconPath: 'M12 1.8 15 8l6.8 1-4.9 4.8 1.2 6.8L12 17.4l-6.1 3.2 1.2-6.8L2.2 9 9 8z'
    }
  });

  PVO.BADGE_DEFINITIONS = badgeDefinitions;

  PVO.attachBadge = function (container, badgeId) {
    const definition = badgeDefinitions[badgeId];
    if (!container || !definition) {
      console.error(`Cannot attach unknown badge: ${badgeId}`);
      return null;
    }

    const existing = Array.from(container.querySelectorAll('[data-badge]'))
      .find(badge => badge.dataset.badge === badgeId);
    if (existing) return existing;

    const badge = document.createElement('span');
    badge.className = definition.className;
    badge.dataset.badge = badgeId;

    if (definition.iconPath) {
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('class', 'garage-exclusive-icon');
      icon.setAttribute('aria-hidden', 'true');
      icon.setAttribute('focusable', 'false');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', definition.iconPath);
      icon.appendChild(path);
      badge.appendChild(icon);
    }

    if (definition.labelKey) {
      const label = document.createElement('span');
      label.dataset.i18n = definition.labelKey;
      label.textContent = PVO.t(definition.labelKey);
      badge.appendChild(label);
    } else {
      badge.appendChild(document.createTextNode(definition.label));
    }

    container.appendChild(badge);
    return badge;
  };

  const hangarButton = document.getElementById('btn-garage');
  if (hangarButton) PVO.attachBadge(hangarButton, 'new');

  const garageDisplay = document.querySelector('#panel-garage .garage-display');
  const exclusiveBadge = garageDisplay && PVO.attachBadge(garageDisplay, 'exclusiveVehicle');
  if (exclusiveBadge) {
    exclusiveBadge.id = 'garage-exclusive-badge';
    exclusiveBadge.hidden = true;
  }
})(window.PVO);
