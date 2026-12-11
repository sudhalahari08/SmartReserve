
from flask import Flask, request, jsonify
from goal_programming import optimize

app = Flask(__name__)


@app.route("/optimize", methods=["POST"])
def run_optimizer():
    try:
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "status": "INVALID_INPUT",
                "error": "A valid JSON object is required"
            }), 400

        resources = data.get("resources")
        requests = data.get("requests")

        if not isinstance(resources, list) or not resources:
            return jsonify({
                "status": "INVALID_INPUT",
                "error": "Resources must be a non-empty list"
            }), 400

        if not isinstance(requests, list) or not requests:
            return jsonify({
                "status": "INVALID_INPUT",
                "error": "Booking requests must be a non-empty list"
            }), 400

        if not all(isinstance(resource, dict) for resource in resources):
            return jsonify({
                "status": "INVALID_INPUT",
                "error": "Every resource must be a JSON object"
            }), 400

        if not all(isinstance(item, dict) for item in requests):
            return jsonify({
                "status": "INVALID_INPUT",
                "error": "Every booking request must be a JSON object"
            }), 400

        result = optimize(resources, requests)

        if not isinstance(result, dict):
            app.logger.error("Optimizer returned an invalid result")
            return jsonify({
                "status": "OPTIMIZATION_FAILED",
                "error": "Optimizer returned an invalid response"
            }), 500

        status = result.get("status")

        if status == "INVALID_INPUT":
            return jsonify(result), 400

        if status == "OPTIMIZATION_FAILED":
            return jsonify(result), 500

        return jsonify(result), 200

    except Exception:
        app.logger.exception("Optimizer execution failed")
        return jsonify({
            "status": "OPTIMIZATION_FAILED",
            "error": "An internal optimizer error occurred"
        }), 500


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=8000,
        debug=True
    )
