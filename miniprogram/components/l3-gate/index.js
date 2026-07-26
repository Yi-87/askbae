Component({
  properties: {
    recordId: String,
    readyOpenids: Array,
    myReady: Boolean
  },
  methods: {
    onReady() {
      if (this.data.myReady) return;
      this.triggerEvent('ready');
    }
  }
});