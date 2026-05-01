import { displayMessage } from '@modules/message-box';
import { displayPopup } from '@modules/popups';
import { displayLoader, hideLoader } from '@modules/loader';
import { getTimestamp } from '@utilities/datetime';
import { downloadBlob } from '@utilities/blobs';
import { getQueryParam } from '@utilities/urls';

function init() {
    bindEventHandlers();
}

function bindEventHandlers() {
    bindSearchBox();
    bindGallerySettingsButton();
    bindOpenGalleryButton();
    bindDownloadGalleryButton();
    bindAddGalleryButton();
    bindEditGalleryButton();
    bindRelinkGalleryButton();
    bindWipeGalleryButton();
    bindWipeAllGalleriesButton();
    bindDeleteGalleryButton();
}

function bindSearchBox() {
    $(document).off('keyup', 'input#galleries-search-term').on('keyup', 'input#galleries-search-term', function (e) {
        const term = $('input#galleries-search-term').val();

        const url = new URL(window.location.href);
        url.searchParams.set('term', term);
        url.searchParams.set('page', '1');

        history.pushState({}, '', url);

        updateGalleryList();
    });
}

export function bindGallerySettingsButton() {
    $(document).off('click', '.btnGallerySettings').on('click', '.btnGallerySettings', function (e) {
        preventDefaults(e);

        let galleryId = $(this).data('gallery-id');

        $.ajax({
            type: 'GET',
            url: `/Account/Settings/${galleryId}`,
            success: function (data) {
                if (data !== undefined) {
                    displayPopup({
                        Title: 'Event settings',
                        CustomHtml: data,
                        Buttons: [{
                            Text: localization.translate('Save'),
                            Class: 'btn-primary-2',
                            Callback: function () {
                                let updatedFields = $('.setting-field[data-updated="true"]');
                                if (updatedFields.length > 0) {
                                    var settingsList = $.map(updatedFields, function (item) {
                                        let element = $(item);
                                        return { key: element.data('setting-name'), value: element.val() };
                                    });

                                    displayLoader(localization.translate('Loading'));
                                    $.ajax({
                                        url: '/Account/UpdateGallerySettings',
                                        method: 'PUT',
                                        data: { model: settingsList, galleryId: galleryId }
                                    })
                                        .done(data => {
                                            if (data.success === true) {
                                                displayMessage(localization.translate('Update_Settings'), localization.translate('Update_Settings_Success'), null, function () {
                                                    window.location.reload();
                                                });
                                            } else if (data.message) {
                                                displayMessage(localization.translate('Update_Settings'), localization.translate('Update_Settings_Failed'), [data.message]);
                                            } else {
                                                displayMessage(localization.translate('Update_Settings'), localization.translate('Update_Settings_Failed'));
                                            }
                                        })
                                        .fail((xhr, error) => {
                                            displayMessage(localization.translate('Update_Settings'), localization.translate('Update_Settings_Failed'), [error]);
                                        });
                                } else {
                                    displayMessage(localization.translate('Update_Settings'), localization.translate('Update_Settings_No_Change'));
                                }
                            }
                        }, {
                            Text: localization.translate('Close')
                        }]
                    });
                } else {
                    displayMessage('Event settings', 'No event-specific settings are available.');
                }
            }
        });
    });
}

function bindOpenGalleryButton() {
    $(document).off('click', '.btnOpenGallery').on('click', '.btnOpenGallery', function (e) {
        preventDefaults(e);

        if ($(this).attr('disabled') == 'disabled') {
            return;
        }

        window.open($(this).data('url'), $(this).data('target'));
    });
}

function bindDownloadGalleryButton() {
    $(document).off('click', '.btnDownloadGallery').on('click', '.btnDownloadGallery', function (e) {
        preventDefaults(e);

        if ($(this).attr('disabled') == 'disabled') {
            return;
        }

        displayLoader(localization.translate('Generating_Download'));

        let row = $(this).closest('tr');
        let id = row.data('gallery-id');
        let name = row.data('gallery-name');
        let secretKey = row.data('gallery-key');

        $.ajax({
            url: '/Gallery/DownloadGallery',
            method: 'POST',
            data: { Id: id, SecretKey: secretKey, FileFilter: [] },
            xhrFields: {
                responseType: 'blob'
            },
        })
            .done((data, status, xhr) => {
                hideLoader();

                try {
                    downloadBlob(`${name}_${getTimestamp()}.zip`, 'application/zip', data, xhr);
                } catch (ex) {
                    displayMessage(localization.translate('Download'), localization.translate('Download_Failed'), [ex]);
                }
            })
            .fail((xhr, error) => {
                hideLoader();
                displayMessage(localization.translate('Download'), localization.translate('Download_Failed'), [error]);
            });
    });
}

function getEventMetadataFields(row = null) {
    return [{
        Id: 'event-type',
        Name: 'Event type',
        Value: row?.data('event-type') ?? '',
        Hint: 'Example: conference, nightclub event, corporate activation, wedding.'
    }, {
        Id: 'organizer-name',
        Name: 'Organizer name',
        Value: row?.data('organizer-name') ?? '',
        Hint: 'Optional name shown on the public upload portal.'
    }, {
        Id: 'event-date',
        Name: 'Event date',
        Type: 'date',
        Value: row?.data('event-date') ?? ''
    }, {
        Id: 'location',
        Name: 'Location',
        Value: row?.data('location') ?? ''
    }, {
        Id: 'welcome-message',
        Name: 'Welcome message',
        Type: 'textarea',
        Value: row?.data('welcome-message') ?? '',
        Hint: 'Short message shown above the upload area.'
    }, {
        Id: 'upload-instructions',
        Name: 'Upload instructions',
        Type: 'textarea',
        Value: row?.data('upload-instructions') ?? '',
        Hint: 'Short guidance for guests uploading photos and videos.'
    }, {
        Id: 'brand-color',
        Name: 'Brand color',
        Type: 'color',
        Value: row?.data('brand-color') || '#1f7aec'
    }, {
        Id: 'logo',
        Name: 'Logo',
        Type: 'file',
        Accept: '.jpg,.jpeg,.png,.webp,.gif',
        Hint: row?.data('logo-path') ? 'A logo is already uploaded. Choose a new file to replace it.' : 'Optional JPG, PNG, WEBP, or GIF up to 2 MB.'
    }];
}

function appendEventMetadata(formData) {
    formData.append('eventType', $('#popup-modal-field-event-type').val() ?? '');
    formData.append('organizerName', $('#popup-modal-field-organizer-name').val() ?? '');
    formData.append('eventDate', $('#popup-modal-field-event-date').val() ?? '');
    formData.append('location', $('#popup-modal-field-location').val() ?? '');
    formData.append('welcomeMessage', $('#popup-modal-field-welcome-message').val() ?? '');
    formData.append('uploadInstructions', $('#popup-modal-field-upload-instructions').val() ?? '');
    formData.append('brandColor', $('#popup-modal-field-brand-color').val() ?? '');

    const logo = $('#popup-modal-field-logo')[0]?.files?.[0];
    if (logo) {
        formData.append('logo', logo);
    }
}

function bindAddGalleryButton() {
    $(document).off('click', '.btnAddGallery').on('click', '.btnAddGallery', function (e) {
        preventDefaults(e);

        if ($(this).attr('disabled') == 'disabled') {
            return;
        }

        $.ajax({
            url: '/Gallery/GenerateSecretKey',
            method: 'GET'
        })
            .done(secretKey => {
                displayPopup({
                    Title: 'Create event',
                    Fields: [{
                        Id: 'gallery-name',
                        Name: 'Event name',
                        Hint: 'Enter the name attendees will recognize for this event.'
                    }, {
                        Id: 'gallery-key',
                        Name: 'Event access key',
                        Hint: 'Guests with this key can open the private event upload portal.',
                        Value: secretKey
                    }, ...getEventMetadataFields()],
                    Buttons: [{
                        Text: localization.translate('Create'),
                        Class: 'btn-primary-2',
                        Callback: function () {
                            displayLoader(localization.translate('Loading'));

                            let name = $('#popup-modal-field-gallery-name').val();
                            if (name == undefined || name.length == 0) {
                                displayMessage('Create event', 'Please enter an event name.');
                                return;
                            }

                            const regex = /^[a-zA-Z0-9\-\s-_~]+$/;
                            if (!regex.test(name)) {
                                displayMessage('Create event', 'Event names can use letters, numbers, spaces, dashes, underscores, and tildes.');
                                return;
                            }

                            let key = $('#popup-modal-field-gallery-key').val();
                            const formData = new FormData();
                            formData.append('Id', '0');
                            formData.append('Name', name);
                            formData.append('SecretKey', key);
                            appendEventMetadata(formData);

                            $.ajax({
                                url: '/Account/AddGallery',
                                method: 'POST',
                                data: formData,
                                processData: false,
                                contentType: false
                            })
                                .done(data => {
                                    if (data.success === true) {
                                        updateGalleryList();
                                        displayMessage('Create event', 'Event created successfully.');
                                    } else if (data.message) {
                                        displayMessage('Create event', 'Event creation failed.', [data.message]);
                                    } else {
                                        displayMessage('Create event', 'Event creation failed.');
                                    }
                                })
                                .fail((xhr, error) => {
                                    displayMessage('Create event', 'Event creation failed.', [error]);
                                });
                        }
                    }, {
                        Text: localization.translate('Close')
                    }]
                });
            });
    });
}

function bindEditGalleryButton() {
    $(document).off('click', '.btnEditGallery').on('click', '.btnEditGallery', function (e) {
        preventDefaults(e);

        if ($(this).attr('disabled') == 'disabled') {
            return;
        }

        let row = $(this).closest('tr');
        displayPopup({
            Title: 'Edit event',
            Fields: [{
                Id: 'gallery-id',
                Value: row.data('gallery-id'),
                Type: 'hidden'
            }, {
                Id: 'gallery-identifier',
                Name: 'Event identifier',
                Value: row.data('gallery-identifier'),
                Disabled: true
            }, {
                Id: 'gallery-name',
                Name: 'Event name',
                Value: row.data('gallery-name'),
                Hint: 'Enter the name attendees will recognize for this event.'
            }, {
                Id: 'gallery-key',
                Name: 'Event access key',
                Value: row.data('gallery-key'),
                Hint: 'Guests with this key can open the private event upload portal.'
            }, ...getEventMetadataFields(row)],
            Buttons: [{
                Text: localization.translate('Update'),
                Class: 'btn-primary-2',
                Callback: function () {
                    displayLoader(localization.translate('Loading'));

                    let id = $('#popup-modal-field-gallery-id').val();
                    if (id == undefined || id.length == 0) {
                        displayMessage(localization.translate('Gallery_Edit'), localization.translate('Gallery_Missing_Id'));
                        return;
                    }

                    let name = $('#popup-modal-field-gallery-name').val();
                    if (name == undefined || name.length == 0) {
                        displayMessage(localization.translate('Gallery_Edit'), localization.translate('Gallery_Missing_Name'));
                        return;
                    }

                    let key = $('#popup-modal-field-gallery-key').val();
                    const formData = new FormData();
                    formData.append('Id', id);
                    formData.append('Name', name);
                    formData.append('SecretKey', key);
                    appendEventMetadata(formData);

                    $.ajax({
                        url: '/Account/EditGallery',
                        method: 'PUT',
                        data: formData,
                        processData: false,
                        contentType: false
                    })
                        .done(data => {
                            if (data.success === true) {
                                updateGalleryList();
                                displayMessage(localization.translate('Gallery_Edit'), localization.translate('Gallery_Edit_Success'));
                            } else if (data.message) {
                                displayMessage(localization.translate('Gallery_Edit'), localization.translate('Gallery_Edit_Failed'), [data.message]);
                            } else {
                                displayMessage(localization.translate('Gallery_Edit'), localization.translate('Gallery_Edit_Failed'));
                            }
                        })
                        .fail((xhr, error) => {
                            displayMessage(localization.translate('Gallery_Edit'), localization.translate('Gallery_Edit_Failed'), [error]);
                        });
                }
            }, {
                Text: localization.translate('Close')
            }]
        });
    });
}

function bindRelinkGalleryButton() {
    $(document).off('click', '.btnRelinkGallery').on('click', '.btnRelinkGallery', function (e) {
        preventDefaults(e);

        if ($(this).attr('disabled') == 'disabled') {
            return;
        }

        let row = $(this).closest('tr');
        displayPopup({
            Title: localization.translate('Gallery_Relink'),
            Fields: [{
                Id: 'gallery-id',
                Value: row.data('gallery-id'),
                Type: 'hidden'
            }, {
                Id: 'gallery-username',
                Name: localization.translate('Username'),
                Value: row.data('gallery-username'),
                Hint: localization.translate('Relink_Username_Hint')
            }],
            Buttons: [{
                Text: localization.translate('Update'),
                Class: 'btn-primary-2',
                Callback: function () {
                    displayLoader(localization.translate('Loading'));

                    let id = $('#popup-modal-field-gallery-id').val();
                    if (id == undefined || id.length == 0) {
                        displayMessage(localization.translate('Gallery_Relink'), localization.translate('Gallery_Missing_Id'));
                        return;
                    }

                    let username = $('#popup-modal-field-gallery-username').val();
                    if (username == undefined || username.length == 0) {
                        displayMessage(localization.translate('Gallery_Relink'), localization.translate('Missing_Username'));
                        return;
                    }

                    $.ajax({
                        url: '/Account/RelinkGallery',
                        method: 'PUT',
                        data: { Id: id, OwnerName: username }
                    })
                        .done(data => {
                            if (data.success === true) {
                                updateGalleryList();
                                displayMessage(localization.translate('Gallery_Relink'), localization.translate('Gallery_Relink_Success'));
                            } else if (data.message) {
                                displayMessage(localization.translate('Gallery_Relink'), localization.translate('Gallery_Relink_Failed'), [data.message]);
                            } else {
                                displayMessage(localization.translate('Gallery_Relink'), localization.translate('Gallery_Relink_Failed'));
                            }
                        })
                        .fail((xhr, error) => {
                            displayMessage(localization.translate('Gallery_Relink'), localization.translate('Gallery_Relink_Failed'), [error]);
                        });
                }
            }, {
                Text: localization.translate('Close')
            }]
        });
    });
}

function bindWipeGalleryButton() {
    $(document).off('click', '.btnWipeGallery').on('click', '.btnWipeGallery', function (e) {
        preventDefaults(e);

        if ($(this).attr('disabled') == 'disabled') {
            return;
        }

        let row = $(this).closest('tr');
        let name = row.data('gallery-name');
        displayPopup({
            Title: localization.translate('Gallery_Wipe'),
            Message: `${name} - ${localization.translate('Gallery_Wipe_Message')}`,
            Fields: [{
                Id: 'gallery-id',
                Value: row.data('gallery-id'),
                Type: 'hidden'
            }],
            Buttons: [{
                Text: localization.translate('Wipe'),
                Class: 'btn-danger',
                Callback: function () {
                    displayLoader(localization.translate('Loading'));

                    let id = $('#popup-modal-field-gallery-id').val();
                    if (id == undefined || id.length == 0) {
                        displayMessage(localization.translate('Gallery_Wipe'), localization.translate('Gallery_Missing_Id'));
                        return;
                    }

                    $.ajax({
                        url: '/Account/WipeGallery',
                        method: 'DELETE',
                        data: { id }
                    })
                        .done(data => {
                            if (data.success === true) {
                                updateGalleryList();
                                displayMessage(localization.translate('Gallery_Wipe'), localization.translate('Gallery_Wipe_Success'));
                            } else if (data.message) {
                                displayMessage(localization.translate('Gallery_Wipe'), localization.translate('Gallery_Wipe_Failed'), [data.message]);
                            } else {
                                displayMessage(localization.translate('Gallery_Wipe'), localization.translate('Gallery_Wipe_Failed'));
                            }
                        })
                        .fail((xhr, error) => {
                            displayMessage(localization.translate('Gallery_Wipe'), localization.translate('Gallery_Wipe_Failed'), [error]);
                        });
                }
            }, {
                Text: localization.translate('Close')
            }]
        });
    });
}

function bindWipeAllGalleriesButton() {
    $(document).off('click', '.btnWipeAllGalleries').on('click', '.btnWipeAllGalleries', function (e) {
        preventDefaults(e);

        if ($(this).attr('disabled') == 'disabled') {
            return;
        }

        displayPopup({
            Title: localization.translate('Wipe_Data'),
            Message: localization.translate('Wipe_Data_Message'),
            Buttons: [{
                Text: localization.translate('Wipe'),
                Class: 'btn-danger',
                Callback: function () {
                    displayLoader(localization.translate('Loading'));

                    $.ajax({
                        url: '/Account/WipeAllGalleries',
                        method: 'DELETE'
                    })
                        .done(data => {
                            if (data.success === true) {
                                updateGalleryList();
                                displayMessage(localization.translate('Wipe_Data'), localization.translate('Wipe_Data_Success'));
                            } else if (data.message) {
                                displayMessage(localization.translate('Wipe_Data'), localization.translate('Wipe_Data_Failed'), [data.message]);
                            } else {
                                displayMessage(localization.translate('Wipe_Data'), localization.translate('Wipe_Data_Failed'));
                            }
                        })
                        .fail((xhr, error) => {
                            displayMessage(localization.translate('Wipe_Data'), localization.translate('Wipe_Data_Failed'), [error]);
                        });
                }
            }, {
                Text: localization.translate('Close')
            }]
        });
    });
}

function bindDeleteGalleryButton() {
    $(document).off('click', '.btnDeleteGallery').on('click', '.btnDeleteGallery', function (e) {
        preventDefaults(e);

        if ($(this).attr('disabled') == 'disabled') {
            return;
        }

        let row = $(this).closest('tr');
        let name = row.data('gallery-name');
        displayPopup({
            Title: localization.translate('Gallery_Delete'),
            Message: localization.translate('Delete_Are_You_Sure'),
            Fields: [{
                Id: 'gallery-id',
                Value: row.data('gallery-id'),
                Type: 'hidden'
            }],
            Buttons: [{
                Text: localization.translate('Delete'),
                Class: 'btn-danger',
                Callback: function () {
                    displayLoader(localization.translate('Loading'));

                    let id = $('#popup-modal-field-gallery-id').val();
                    if (id == undefined || id.length == 0) {
                        displayMessage(localization.translate('Gallery_Delete'), localization.translate('Gallery_Missing_Id'));
                        return;
                    }

                    $.ajax({
                        url: '/Account/DeleteGallery',
                        method: 'DELETE',
                        data: { id }
                    })
                        .done(data => {
                            if (data.success === true) {
                                updateGalleryList();
                                displayMessage(localization.translate('Gallery_Delete'), localization.translate('Gallery_Delete_Success'));
                            } else if (data.message) {
                                displayMessage(localization.translate('Gallery_Delete'), localization.translate('Gallery_Delete_Failed'), [data.message]);
                            } else {
                                displayMessage(localization.translate('Gallery_Delete'), localization.translate('Gallery_Delete_Failed'));
                            }
                        })
                        .fail((xhr, error) => {
                            displayMessage(localization.translate('Gallery_Delete'), localization.translate('Gallery_Delete_Failed'), [error]);
                        });
                }
            }, {
                Text: localization.translate('Close')
            }]
        });
    });
}

export function updateGalleryList() {
    const term = getQueryParam('term') ?? '';
    const page = getQueryParam('page') ?? 1;
    const limit = getQueryParam('limit') ?? 50;
    
    $.ajax({
        type: 'GET',
        url: `/Account/GalleriesList?term=${term}&page=${page}&limit=${limit}`,
        success: function (data) {
            $('#galleries-list').html(data);
            bindEventHandlers();
        }
    });
}

export default init;
